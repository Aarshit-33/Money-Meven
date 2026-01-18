import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, Wallet } from '@prisma/client';

@Injectable()
export class WalletsService {
    constructor(private prisma: PrismaService) { }

    async create(userId: string, data: Prisma.WalletCreateWithoutUserInput): Promise<Wallet> {
        return this.prisma.wallet.create({
            data: {
                ...data,
                userId,
            },
        });
    }

    async findAll(userId: string): Promise<Wallet[]> {
        return this.prisma.wallet.findMany({
            where: { userId },
            orderBy: { createdAt: 'asc' },
        });
    }

    async findOne(id: string, userId: string): Promise<Wallet> {
        const wallet = await this.prisma.wallet.findFirst({
            where: { id, userId },
        });
        if (!wallet) {
            throw new NotFoundException('Wallet not found');
        }
        return wallet;
    }
}
