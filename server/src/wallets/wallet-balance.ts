import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';

/** How a transaction changes its wallet: money in is positive, money out is negative. */
export function balanceEffect(type: TransactionType, amount: Prisma.Decimal): Prisma.Decimal {
    return type === 'INCOME' || type === 'TRANSFER_IN' ? amount : amount.negated();
}

export const archivedWallet = () => new ConflictException('This uses an archived wallet. Restore the wallet first.');

/**
 * The only way a balance changes. The database does the adding, so changes made at the same time
 * can't overwrite each other, and an archived wallet never matches, so its hidden balance stays zero.
 */
export async function changeBalance(tx: Prisma.TransactionClient, walletId: string, change: Prisma.Decimal) {
    const { count } = await tx.wallet.updateMany({
        where: { id: walletId, archivedAt: null },
        data: { balance: { increment: change } },
    });
    if (count === 0) throw archivedWallet();
}

/** Locks several wallets, always in the same order, so two moves in opposite directions can't block each other. */
export async function lockWallets(tx: Prisma.TransactionClient, walletIds: string[]) {
    if (walletIds.length === 0) return;
    await tx.$queryRaw`SELECT "id" FROM "wallets" WHERE "id" IN (${Prisma.join(walletIds)}) ORDER BY "id" FOR NO KEY UPDATE`;
}

/** For group money, also pass the group's currency: ₹20 must never be taken from a dollar wallet as $20. */
export async function checkWalletOwner(tx: Prisma.TransactionClient, walletId: string, userId: string, groupCurrency?: string) {
    const wallet = await tx.wallet.findUnique({ where: { id: walletId } });
    if (!wallet) throw new NotFoundException('Wallet not found');
    if (wallet.userId !== userId) throw new ForbiddenException('Access denied');
    if (groupCurrency && wallet.currency !== groupCurrency) {
        throw new BadRequestException(`This wallet uses ${wallet.currency}, but the group uses ${groupCurrency}`);
    }
    return wallet;
}
