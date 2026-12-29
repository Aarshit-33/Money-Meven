import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { balanceEffect, changeBalance, checkWalletOwner, lockWallets } from '../wallets/wallet-balance';
import { CreateTransactionDto, UpdateTransactionDto } from './dto/transaction.dto';
import { TransactionQueryDto } from './dto/transaction-query.dto';

@Injectable()
export class TransactionsService {
    constructor(private prisma: PrismaService) { }

    async create(userId: string, data: CreateTransactionDto) {
        const { walletId, type, category, description, date } = data;
        const amount = new Prisma.Decimal(data.amount);

        return this.prisma.$transaction(async (tx) => {
            await checkWalletOwner(tx, walletId, userId);
            await changeBalance(tx, walletId, balanceEffect(type, amount));
            return tx.walletTransaction.create({
                data: { walletId, type, amount, category, description, date },
            });
        });
    }

    async findAll(userId: string, query: TransactionQueryDto) {
        const { walletId, type, search, limit, offset } = query;
        if (walletId) {
            await checkWalletOwner(this.prisma, walletId, userId);
        }

        const where: Prisma.WalletTransactionWhereInput = { wallet: { userId }, walletId, type, deletedAt: null };
        if (search) {
            const text = { contains: search, mode: 'insensitive' as const };
            where.OR = [{ description: text }, { category: text }];
        }

        const [items, total] = await Promise.all([
            this.prisma.walletTransaction.findMany({
                where,
                // The id settles ties, so no row is repeated or skipped between pages.
                orderBy: [{ date: 'desc' }, { id: 'desc' }],
                take: limit,
                skip: offset,
            }),
            this.prisma.walletTransaction.count({ where }),
        ]);
        return { items, total };
    }

    async update(userId: string, transactionId: string, data: UpdateTransactionDto) {
        return this.prisma.$transaction(async (tx) => {
            const old = await this.lockTransaction(tx, transactionId, userId);

            const walletId = data.walletId ?? old.walletId;
            const type = data.type ?? old.type;
            const amount = data.amount !== undefined ? new Prisma.Decimal(data.amount) : old.amount;

            const undoOld = balanceEffect(old.type, old.amount).negated();
            const applyNew = balanceEffect(type, amount);

            if (walletId === old.walletId) {
                await changeBalance(tx, walletId, undoOld.add(applyNew));
            } else {
                await checkWalletOwner(tx, walletId, userId);
                await lockWallets(tx, [old.walletId, walletId]);
                await changeBalance(tx, old.walletId, undoOld);
                await changeBalance(tx, walletId, applyNew);
            }

            return tx.walletTransaction.update({
                where: { id: transactionId },
                data: { walletId, type, amount, category: data.category, description: data.description, date: data.date },
            });
        });
    }

    async delete(userId: string, transactionId: string) {
        return this.prisma.$transaction(async (tx) => {
            const old = await this.lockTransaction(tx, transactionId, userId);
            await changeBalance(tx, old.walletId, balanceEffect(old.type, old.amount).negated());
            return tx.walletTransaction.update({
                where: { id: transactionId },
                data: { deletedAt: new Date() },
            });
        });
    }

    /** Locks the row first, so a second edit or delete waits and then sees the finished result. */
    private async lockTransaction(tx: Prisma.TransactionClient, id: string, userId: string) {
        await tx.$queryRaw`SELECT "id" FROM "wallet_transactions" WHERE "id" = ${id} FOR UPDATE`;
        const transaction = await tx.walletTransaction.findUnique({ where: { id }, include: { wallet: true } });
        if (!transaction || transaction.deletedAt) throw new NotFoundException('Transaction not found');
        if (transaction.wallet.userId !== userId) throw new ForbiddenException('Access denied');
        if (transaction.sharedExpenseId) {
            throw new ConflictException('This is the payment for a group expense. Change it in the group instead.');
        }
        if (transaction.settlementId) {
            throw new ConflictException('This belongs to an approved settlement, so it is final.');
        }
        if (transaction.transferId) {
            throw new ConflictException('This moved money between two of your wallets, so it is final.');
        }
        return transaction;
    }
}
