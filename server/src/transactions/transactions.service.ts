import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, TransactionType, WalletTransaction } from '@prisma/client';

@Injectable()
export class TransactionsService {
    constructor(private prisma: PrismaService) { }

    async create(userId: string, data: { walletId: string; type: TransactionType; amount: number | string; category?: string; description?: string }) {
        const { walletId, type, amount, category, description } = data;
        const amountDec = new Prisma.Decimal(amount);

        return this.prisma.$transaction(async (tx) => {
            // 1. Verify Wallet Ownership & Lock
            const wallet = await tx.wallet.findUnique({
                where: { id: walletId },
            });

            if (!wallet) throw new NotFoundException('Wallet not found');
            if (wallet.userId !== userId) throw new ForbiddenException('Access denied');

            // 2. Calculate New Balance
            let newBalance = wallet.balance;
            if (type === 'INCOME' || type === 'TRANSFER_IN') {
                newBalance = newBalance.add(amountDec);
            } else {
                newBalance = newBalance.sub(amountDec);
            }

            // Prevent negative balance for Cash/Bank if desired (optional, enforcing for now to be safe)
            // if (newBalance.isNegative() && type === 'EXPENSE') {
            //   throw new BadRequestException('Insufficient funds');
            // }

            // 3. Update Wallet Balance
            await tx.wallet.update({
                where: { id: walletId },
                data: { balance: newBalance },
            });

            // 4. Create Transaction Record
            const transaction = await tx.walletTransaction.create({
                data: {
                    walletId,
                    type,
                    amount: amountDec, // Store absolute amount usually? Or signed? Schema says 'amount', logic usually implies positive magnitude with Type determining direction.
                    // Let's store Positive Magnitude.
                    category,
                    description,
                },
            });

            return transaction;
        });
    }

    async findAll(userId: string, walletId?: string) {
        if (walletId) {
            // Verify access
            const wallet = await this.prisma.wallet.findUnique({ where: { id: walletId } });
            if (wallet?.userId !== userId) throw new ForbiddenException('Access denied');

            return this.prisma.walletTransaction.findMany({
                where: { walletId },
                orderBy: { date: 'desc' },
            });
        }

        // All user transactions
        return this.prisma.walletTransaction.findMany({
            where: { wallet: { userId } },
            orderBy: { date: 'desc' },
        });
    }
    async update(userId: string, transactionId: string, data: { walletId?: string; type?: TransactionType; amount?: number; category?: string; description?: string }) {
        return this.prisma.$transaction(async (tx) => {
            // 1. Fetch Existing Transaction
            const oldTransaction = await tx.walletTransaction.findUnique({
                where: { id: transactionId },
                include: { wallet: true }
            });

            if (!oldTransaction) throw new NotFoundException('Transaction not found');
            if (oldTransaction.wallet.userId !== userId) throw new ForbiddenException('Access denied');

            // 2. Prepare New Data (User might update some or all fields)
            const newWalletId = data.walletId || oldTransaction.walletId;
            const newType = data.type || oldTransaction.type;
            const newAmount = data.amount !== undefined ? new Prisma.Decimal(data.amount) : oldTransaction.amount;

            // 3. Revert Old Transaction Effect on Old Wallet
            let oldWalletBalance = oldTransaction.wallet.balance;

            // If reverting an INCOME, we subtract. If reverting EXPENSE, we add.
            if (oldTransaction.type === 'INCOME' || oldTransaction.type === 'TRANSFER_IN') {
                oldWalletBalance = oldWalletBalance.sub(oldTransaction.amount);
            } else {
                oldWalletBalance = oldWalletBalance.add(oldTransaction.amount);
            }

            // Update Old Wallet Balance (Optimistically, might be same as new wallet)
            await tx.wallet.update({
                where: { id: oldTransaction.walletId },
                data: { balance: oldWalletBalance }
            });

            // 4. Apply New Transaction Effect on New Wallet
            // We need to fetch the new wallet if it's different, or refetch the old wallet (since we just updated it)
            // Ideally, we handle "Same Wallet" vs "Different Wallet" cases carefully.

            let targetWallet = await tx.wallet.findUnique({ where: { id: newWalletId } });
            if (!targetWallet) throw new NotFoundException('Target wallet not found');
            if (targetWallet.userId !== userId) throw new ForbiddenException('Access to target wallet denied');

            // If it's the same wallet, it now has the "Reverted" balance.
            let newTargetBalance = targetWallet.balance;

            if (newType === 'INCOME' || newType === 'TRANSFER_IN') {
                newTargetBalance = newTargetBalance.add(newAmount);
            } else {
                newTargetBalance = newTargetBalance.sub(newAmount);
            }

            await tx.wallet.update({
                where: { id: newWalletId },
                data: { balance: newTargetBalance }
            });

            // 5. Update Transaction Record
            return tx.walletTransaction.update({
                where: { id: transactionId },
                data: {
                    walletId: newWalletId,
                    type: newType,
                    amount: newAmount,
                    category: data.category,
                    description: data.description
                }
            });
        });
    }

    async delete(userId: string, transactionId: string) {
        return this.prisma.$transaction(async (tx) => {
            // 1. Fetch Transaction
            const transaction = await tx.walletTransaction.findUnique({
                where: { id: transactionId },
                include: { wallet: true }
            });

            if (!transaction) throw new NotFoundException('Transaction not found');
            if (transaction.wallet.userId !== userId) throw new ForbiddenException('Access denied');

            // 2. Revert Balance Effect
            let newBalance = transaction.wallet.balance;
            if (transaction.type === 'INCOME' || transaction.type === 'TRANSFER_IN') {
                newBalance = newBalance.sub(transaction.amount);
            } else {
                newBalance = newBalance.add(transaction.amount);
            }

            // 3. Update Wallet
            await tx.wallet.update({
                where: { id: transaction.walletId },
                data: { balance: newBalance }
            });

            // 4. Soft Delete Transaction
            return tx.walletTransaction.update({
                where: { id: transactionId },
                data: { deletedAt: new Date() }
            });
        });
    }
}
