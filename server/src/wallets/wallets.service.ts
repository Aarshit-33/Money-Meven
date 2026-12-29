import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, Wallet } from '@prisma/client';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { balanceEffect, changeBalance, checkWalletOwner, lockWallets } from './wallet-balance';

@Injectable()
export class WalletsService {
    constructor(private prisma: PrismaService) { }

    async create(userId: string, data: CreateWalletDto): Promise<Wallet> {
        return this.prisma.wallet.create({
            data: {
                ...data,
                userId,
            },
        });
    }

    /** Includes archived wallets, because past transactions still need their name and currency. */
    async findAll(userId: string): Promise<Wallet[]> {
        return this.prisma.wallet.findMany({
            where: { userId },
            orderBy: { createdAt: 'asc' },
        });
    }

    async findOne(id: string, userId: string): Promise<Wallet> {
        return this.findOwn(this.prisma, id, userId);
    }

    async rename(userId: string, id: string, name: string): Promise<Wallet> {
        await this.findOwn(this.prisma, id, userId);
        return this.prisma.wallet.update({ where: { id }, data: { name } });
    }

    async restore(userId: string, id: string): Promise<Wallet> {
        await this.findOwn(this.prisma, id, userId);
        return this.prisma.wallet.update({ where: { id }, data: { archivedAt: null } });
    }

    /** Deletes a wallet that was never used. One with history is archived, so no past entry is lost. */
    async remove(userId: string, id: string, moveTo?: string): Promise<{ result: 'DELETED' | 'ARCHIVED' }> {
        return this.prisma.$transaction(async (tx) => {
            // Every balance change and new payment waits for this lock, so nothing can slip in between the checks.
            await lockWallets(tx, moveTo ? [id, moveTo] : [id]);
            const wallet = await this.findOwn(tx, id, userId);
            if (wallet.archivedAt) throw new ConflictException('This wallet is already archived');

            if (await tx.settlement.count({ where: { payerWalletId: id, status: 'PENDING' } })) {
                throw new ConflictException('A payment from this wallet is still waiting for approval. Try again once it is answered.');
            }
            if (!wallet.balance.isZero()) {
                if (!moveTo) throw new ConflictException('This wallet still has a balance. Choose another wallet to move it to.');
                await this.moveBalance(tx, wallet, moveTo);
            }

            const entries = await tx.walletTransaction.count({ where: { walletId: id } });
            const payments = await tx.settlement.count({ where: { payerWalletId: id } });
            if (entries + payments === 0) {
                await tx.wallet.delete({ where: { id } });
                return { result: 'DELETED' };
            }
            await tx.wallet.update({ where: { id }, data: { archivedAt: new Date() } });
            return { result: 'ARCHIVED' };
        });
    }

    /** Both sides are transfers, so reports don't count them. A balance below zero is paid off by the other wallet. */
    private async moveBalance(tx: Prisma.TransactionClient, wallet: Wallet, targetId: string) {
        const target = await checkWalletOwner(tx, targetId, wallet.userId);
        if (target.id === wallet.id) throw new BadRequestException('Choose a different wallet to move the balance to');
        if (target.currency !== wallet.currency) {
            throw new BadRequestException(`The balance is in ${wallet.currency}, but the other wallet uses ${target.currency}`);
        }

        const amount = wallet.balance.abs();
        const [from, to] = wallet.balance.isPositive() ? [wallet, target] : [target, wallet];
        const transferId = randomUUID();
        for (const side of [
            { walletId: from.id, type: 'TRANSFER_OUT' as const, description: `Moved to ${to.name}` },
            { walletId: to.id, type: 'TRANSFER_IN' as const, description: `Moved from ${from.name}` },
        ]) {
            await changeBalance(tx, side.walletId, balanceEffect(side.type, amount));
            await tx.walletTransaction.create({ data: { ...side, amount, transferId } });
        }
    }

    private async findOwn(db: Prisma.TransactionClient, id: string, userId: string): Promise<Wallet> {
        const wallet = await db.wallet.findFirst({
            where: { id, userId },
        });
        if (!wallet) {
            throw new NotFoundException('Wallet not found');
        }
        return wallet;
    }
}
