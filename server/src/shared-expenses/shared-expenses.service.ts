import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerMember, Prisma, SharedExpense } from '@prisma/client';
import { fromCents, splitEqually, toCents } from '../common/money';
import { lockOpenGroup } from '../group-ledgers/open-group';
import { balanceEffect, changeBalance, checkWalletOwner, lockWallets } from '../wallets/wallet-balance';
import { CreateSharedExpenseDto, SharedExpenseQueryDto, SplitDto, UpdateSharedExpenseDto } from './dto/shared-expense.dto';

const expenseDetails = {
    splits: true,
    payer: { include: { user: { select: { name: true, username: true } } } },
} satisfies Prisma.SharedExpenseInclude;

@Injectable()
export class SharedExpensesService {
    constructor(private prisma: PrismaService) { }

    async create(userId: string, data: CreateSharedExpenseDto) {
        const ledger = await this.prisma.groupLedger.findUnique({
            where: { id: data.ledgerId },
            include: { members: { orderBy: { joinedAt: 'asc' } } },
        });
        if (!ledger) throw new NotFoundException('Ledger not found');
        if (!ledger.members.some((m) => m.userId === userId)) {
            throw new ForbiddenException('You are not a member of this group');
        }

        const payer = this.findPayer(ledger.members, data.payerId ?? userId);

        // The bill, its shares and the wallet payment are saved together or not at all.
        return this.prisma.$transaction(async (tx) => {
            await lockOpenGroup(tx, ledger.id);
            const expense = await tx.sharedExpense.create({
                data: {
                    ledgerId: data.ledgerId,
                    payerId: payer.id,
                    amount: data.amount,
                    description: data.description,
                    category: data.category,
                    date: data.date,
                    createdById: userId,
                    splits: { create: this.buildSplits(ledger.members, data.amount, data.splits) },
                },
                include: expenseDetails,
            });
            if (data.walletId !== undefined) {
                await this.payFromWallet(tx, userId, payer, data.walletId, expense, ledger.currency);
            }
            return expense;
        });
    }

    async findAll(userId: string, { ledgerId, limit, offset }: SharedExpenseQueryDto) {
        // Verify membership
        const membership = await this.prisma.ledgerMember.findUnique({
            where: { ledgerId_userId: { ledgerId, userId } },
        });
        if (!membership) throw new ForbiddenException('Access denied');

        const where = { ledgerId, deletedAt: null };
        const [items, total] = await Promise.all([
            this.prisma.sharedExpense.findMany({
                where,
                include: expenseDetails,
                // The id settles ties, so no row is repeated or skipped between pages.
                orderBy: [{ date: 'desc' }, { id: 'desc' }],
                take: limit,
                skip: offset,
            }),
            this.prisma.sharedExpense.count({ where }),
        ]);
        return { items, total };
    }

    async update(userId: string, expenseId: string, data: UpdateSharedExpenseDto) {
        return this.prisma.$transaction(async (tx) => {
            const expense = await this.lockOwnExpense(tx, userId, expenseId, 'edit');
            const members = expense.ledger.members;

            const update: Prisma.SharedExpenseUncheckedUpdateInput = {
                description: data.description,
                category: data.category,
                date: data.date,
                amount: data.amount,
            };
            if (data.payerId !== undefined) {
                update.payerId = this.findPayer(members, data.payerId).id;
            }
            if (data.amount !== undefined || data.splits !== undefined) {
                update.splits = {
                    deleteMany: {},
                    create: this.buildSplits(members, data.amount ?? expense.amount, data.splits),
                };
            }

            const updated = await tx.sharedExpense.update({
                where: { id: expenseId },
                data: update,
                include: expenseDetails,
            });

            const payment = await this.findWalletPayment(tx, expenseId);
            const oldWalletId = payment?.walletId ?? null;
            const payer = members.find((m) => m.id === updated.payerId)!;
            // If someone else is now the payer, the old wallet no longer applies.
            const keptWalletId = payer.userId === userId ? oldWalletId : null;
            const walletId = data.walletId === undefined ? keptWalletId : data.walletId;

            if (payment && payer.userId === userId && walletId === payment.walletId && payment.amount.equals(updated.amount)) {
                // The balance stays the same, so this also works when the wallet was archived since.
                const { description, category, date } = updated;
                await tx.walletTransaction.update({ where: { id: payment.id }, data: { description, category, date } });
                return updated;
            }

            // Undo the old wallet payment, then pay again with the new details.
            await lockWallets(tx, [oldWalletId, data.walletId].filter((id) => typeof id === 'string'));
            await this.undoWalletPayment(tx, expenseId);
            if (walletId !== null) {
                await this.payFromWallet(tx, userId, payer, walletId, updated, expense.ledger.currency);
            }
            return updated;
        });
    }

    async delete(userId: string, expenseId: string) {
        return this.prisma.$transaction(async (tx) => {
            await this.lockOwnExpense(tx, userId, expenseId, 'delete');
            await this.undoWalletPayment(tx, expenseId);
            return tx.sharedExpense.update({
                where: { id: expenseId },
                data: { deletedAt: new Date() },
            });
        });
    }

    /** Records the bill as an expense in the payer's own wallet and lowers its balance. */
    private async payFromWallet(tx: Prisma.TransactionClient, userId: string, payer: LedgerMember, walletId: string, expense: SharedExpense, currency: string) {
        if (payer.userId !== userId) {
            throw new BadRequestException('You can only choose a wallet when you are the payer');
        }
        await checkWalletOwner(tx, walletId, userId, currency);
        await changeBalance(tx, walletId, balanceEffect('EXPENSE', expense.amount));
        await tx.walletTransaction.create({
            data: {
                walletId,
                type: 'EXPENSE',
                amount: expense.amount,
                category: expense.category,
                description: expense.description,
                date: expense.date,
                sharedExpenseId: expense.id,
            },
        });
    }

    private findWalletPayment(tx: Prisma.TransactionClient, expenseId: string) {
        return tx.walletTransaction.findFirst({ where: { sharedExpenseId: expenseId, deletedAt: null } });
    }

    /** Gives the money back to the wallet that paid, if there was one. */
    private async undoWalletPayment(tx: Prisma.TransactionClient, expenseId: string) {
        const payment = await this.findWalletPayment(tx, expenseId);
        if (!payment) return;
        await changeBalance(tx, payment.walletId, balanceEffect(payment.type, payment.amount).negated());
        await tx.walletTransaction.update({ where: { id: payment.id }, data: { deletedAt: new Date() } });
    }

    private findPayer(members: LedgerMember[], payerUserId: string): LedgerMember {
        const payer = members.find((m) => m.userId === payerUserId);
        if (!payer) throw new BadRequestException('The payer is not a member of this group');
        return payer;
    }

    /** Shares are checked and stored so that they always add up to exactly the total. */
    private buildSplits(members: LedgerMember[], total: Prisma.Decimal | number, splits?: SplitDto[]) {
        const totalCents = toCents(total);
        if (!splits) {
            const shares = splitEqually(totalCents, members.length);
            return members.map((m, i) => ({ memberId: m.id, amountOwed: fromCents(shares[i]) }));
        }

        const splitCents = splits.reduce((sum, s) => sum + toCents(s.amount), 0);
        if (splitCents !== totalCents) {
            throw new BadRequestException(
                `The shares add up to ${fromCents(splitCents).toFixed(2)}, but the total is ${fromCents(totalCents).toFixed(2)}`,
            );
        }
        return splits.map((s) => {
            const member = members.find((m) => m.userId === s.userId);
            if (!member) throw new BadRequestException('A split includes someone who is not in this group');
            return { memberId: member.id, amountOwed: s.amount };
        });
    }

    /** Only the person who added an expense may change it. The row lock makes a second edit or delete wait. */
    private async lockOwnExpense(tx: Prisma.TransactionClient, userId: string, id: string, action: 'edit' | 'delete') {
        await tx.$queryRaw`SELECT "id" FROM "shared_expenses" WHERE "id" = ${id} FOR UPDATE`;
        const expense = await tx.sharedExpense.findUnique({
            where: { id },
            include: { ledger: { include: { members: { orderBy: { joinedAt: 'asc' } } } } },
        });
        if (!expense || expense.deletedAt) throw new NotFoundException('Expense not found');
        if (!expense.ledger.members.some((m) => m.userId === userId)) {
            throw new ForbiddenException('You are not a member of this group');
        }
        if (expense.createdById !== userId) {
            throw new ForbiddenException(`Only the person who added this expense can ${action} it`);
        }
        await lockOpenGroup(tx, expense.ledgerId);
        return expense;
    }
}
