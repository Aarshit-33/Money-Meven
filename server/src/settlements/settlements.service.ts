import { Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, Settlement } from '@prisma/client';
import { archivedWallet, balanceEffect, changeBalance, checkWalletOwner, lockWallets } from '../wallets/wallet-balance';
import { lockOpenGroup } from '../group-ledgers/open-group';
import { suggestPayments } from './balances';
import { loadBalances } from './load-balances';
import { CreateSettlementDto, SettlementQueryDto, UpdateSettlementDto } from './dto/settlement.dto';

/** The payer's choice of wallet is private, so it is never sent to anyone else in the group. */
function withoutWallet<T extends Settlement>(settlement: T): Omit<T, 'payerWalletId'> {
    const copy: Partial<T> = { ...settlement };
    delete copy.payerWalletId;
    return copy as Omit<T, 'payerWalletId'>;
}

@Injectable()
export class SettlementsService {
    constructor(private prisma: PrismaService) { }

    async create(userId: string, data: CreateSettlementDto) {
        // 1. Verify Membership
        const payer = await this.prisma.ledgerMember.findUnique({
            where: { ledgerId_userId: { ledgerId: data.ledgerId, userId } },
            include: { ledger: true }
        });
        if (!payer) throw new ForbiddenException('You are not a member of this group');

        // 2. Verify Payee is in group
        const payee = await this.prisma.ledgerMember.findUnique({
            where: { id: data.payeeId }
        });
        if (!payee || payee.ledgerId !== data.ledgerId) {
            throw new BadRequestException('Payee must be a member of this group');
        }

        if (payer.id === payee.id) {
            throw new BadRequestException('Cannot settle with yourself');
        }

        // 3. Create Settlement
        return this.prisma.$transaction(async (tx) => {
            await lockOpenGroup(tx, data.ledgerId);
            if (data.walletId !== undefined) {
                // Locked, so the wallet can't be archived while a payment from it is being saved.
                await lockWallets(tx, [data.walletId]);
                const wallet = await checkWalletOwner(tx, data.walletId, userId, payer.ledger.currency);
                if (wallet.archivedAt) throw archivedWallet();
            }
            const settlement = await tx.settlement.create({
                data: {
                    ledgerId: data.ledgerId,
                    payerId: payer.id,
                    payeeId: data.payeeId,
                    amount: data.amount,
                    status: 'PENDING',
                    payerWalletId: data.walletId,
                }
            });
            return withoutWallet(settlement);
        });
    }

    async findAll(userId: string, { ledgerId, status, limit, offset }: SettlementQueryDto) {
        if (ledgerId) {
            // Verify access
            const member = await this.prisma.ledgerMember.findUnique({
                where: { ledgerId_userId: { ledgerId, userId } }
            });
            if (!member) throw new ForbiddenException('Access denied');
        }

        const where: Prisma.SettlementWhereInput = ledgerId
            ? { ledgerId, status }
            : { status, OR: [{ payer: { userId } }, { payee: { userId } }] };
        const [items, total] = await Promise.all([
            this.prisma.settlement.findMany({
                where,
                include: {
                    ledger: { select: { name: true, currency: true } },
                    payer: { include: { user: { select: { id: true, name: true, username: true } } } },
                    payee: { include: { user: { select: { id: true, name: true, username: true } } } }
                },
                // The id settles ties, so no row is repeated or skipped between pages.
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                take: limit,
                skip: offset
            }),
            this.prisma.settlement.count({ where })
        ]);
        return { items: items.map(withoutWallet), total };
    }

    async updateStatus(userId: string, id: string, { status, walletId }: UpdateSettlementDto) {
        const settlement = await this.prisma.settlement.findUnique({
            where: { id },
            include: { payer: { include: { user: true } }, payee: { include: { user: true } }, ledger: true }
        });

        if (!settlement) throw new NotFoundException('Settlement not found');

        // Only Payee can change status (Approve/Reject)
        if (settlement.payee.userId !== userId) {
            throw new ForbiddenException('Only the payee can update the settlement status');
        }

        if (walletId !== undefined) {
            if (status !== 'APPROVED') throw new BadRequestException('A wallet is only needed when approving');
            await checkWalletOwner(this.prisma, walletId, userId, settlement.ledger.currency);
        }

        // The answer and both wallet changes are saved together or not at all.
        return this.prisma.$transaction(async (tx) => {
            await lockOpenGroup(tx, settlement.ledgerId);
            // Only a pending settlement can be answered, and only once, even if two answers arrive together.
            const { count } = await tx.settlement.updateMany({
                where: { id, status: 'PENDING' },
                data: { status }
            });
            if (count === 0) throw new ConflictException('This settlement has already been answered');

            const answered = await tx.settlement.findUniqueOrThrow({ where: { id } });
            if (status === 'APPROVED') {
                await this.moveMoney(tx, answered, {
                    payer: settlement.payer.user.name || settlement.payer.user.username,
                    payee: settlement.payee.user.name || settlement.payee.user.username
                }, walletId);
            }
            return withoutWallet(answered);
        });
    }

    /**
     * Takes the money out of the payer's wallet and puts it into the payee's.
     * Each side is optional. They are transfers, so reports don't count them as spending or income.
     */
    private async moveMoney(tx: Prisma.TransactionClient, settlement: Settlement, names: { payer: string; payee: string }, payeeWalletId?: string) {
        const sides = [
            { walletId: settlement.payerWalletId, type: 'TRANSFER_OUT' as const, description: `Paid ${names.payee}` },
            { walletId: payeeWalletId, type: 'TRANSFER_IN' as const, description: `Received from ${names.payer}` }
        ].flatMap(({ walletId, ...side }) => (walletId ? [{ walletId, ...side }] : []));

        await lockWallets(tx, sides.map(side => side.walletId));
        for (const side of sides) {
            await changeBalance(tx, side.walletId, balanceEffect(side.type, settlement.amount));
            await tx.walletTransaction.create({
                data: { ...side, amount: settlement.amount, settlementId: settlement.id }
            });
        }
    }

    async getBalances(userId: string, ledgerId: string) {
        // Verify access and get all members
        const ledger = await this.prisma.groupLedger.findUnique({
            where: { id: ledgerId },
            include: { members: { include: { user: { select: { id: true, name: true, username: true } } } } }
        });

        if (!ledger) throw new NotFoundException('Ledger not found');

        const userMember = ledger.members.find(m => m.userId === userId);
        if (!userMember) throw new ForbiddenException('Access denied');

        const balances = await loadBalances(this.prisma, ledgerId);
        const users = new Map(ledger.members.map(m => [m.id, m.user]));

        return {
            balances: [...balances].map(([memberId, cents]) => ({
                memberId,
                user: users.get(memberId),
                amount: cents / 100
            })),
            suggestedPayments: suggestPayments(balances).map(p => ({
                fromId: p.fromId,
                toId: p.toId,
                amount: p.cents / 100,
                fromUser: users.get(p.fromId),
                toUser: users.get(p.toId)
            }))
        };
    }
}
