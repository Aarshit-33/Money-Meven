import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, LedgerMember } from '@prisma/client';

@Injectable()
export class SharedExpensesService {
    constructor(private prisma: PrismaService) { }

    async create(userId: string, data: { ledgerId: string; amount: number; description: string; category?: string; payerId?: string; splits: { userId: string; amount: number }[] }) {
        const actualPayerId = data.payerId || userId;
        return this.prisma.$transaction(async (tx: any) => {
            // 1. Validate Ledger Membership
            const ledger = await tx.groupLedger.findUnique({
                where: { id: data.ledgerId },
                include: { members: true },
            });
            if (!ledger) throw new NotFoundException('Ledger not found');

            const memberMap = new Map<string, LedgerMember>(
                ledger.members.map((m: any) => [m.userId, m])
            );
            const payerMember = memberMap.get(actualPayerId);

            if (!payerMember) throw new ForbiddenException('You are not a member of this ledger');

            // 2. Validate Splits
            const totalSplit = data.splits.reduce((sum, s) => sum + s.amount, 0);
            if (Math.abs(totalSplit - data.amount) > 0.01) {
                throw new BadRequestException(`Split amount ${totalSplit} does not match total ${data.amount}`);
            }

            // 3. Create Expense
            const expense = await tx.sharedExpense.create({
                data: {
                    ledgerId: data.ledgerId,
                    payerId: payerMember.id,
                    amount: data.amount,
                    description: data.description,
                    category: data.category,
                    createdById: userId,
                    splits: {
                        create: data.splits.map(s => {
                            const member = memberMap.get(s.userId);
                            if (!member) throw new BadRequestException(`User ${s.userId} is not a member`);
                            return {
                                memberId: member.id,
                                amountOwed: s.amount,
                            };
                        }),
                    },
                },
                include: {
                    splits: true,
                    payer: {
                        include: {
                            user: {
                                select: {
                                    name: true,
                                    email: true,
                                    username: true
                                }
                            }
                        }
                    }
                },
            });

            return expense;
        });
    }

    async findAll(userId: string, ledgerId: string) {
        // Verify membership
        const membership = await this.prisma.ledgerMember.findUnique({
            where: { ledgerId_userId: { ledgerId, userId } },
        });
        if (!membership) throw new ForbiddenException('Access denied');

        return this.prisma.sharedExpense.findMany({
            where: { ledgerId },
            include: {
                payer: { include: { user: { select: { name: true, email: true } } } },
                splits: { include: { member: { include: { user: { select: { name: true } } } } } },
            },
            orderBy: { date: 'desc' },
        });
    }
    async update(userId: string, expenseId: string, data: { amount?: number; description?: string; payerId?: string; splits?: { userId: string; amount: number }[] }) {
        // 1. Verify Expense Exists & User Access
        const expense = await this.prisma.sharedExpense.findUnique({
            where: { id: expenseId },
            include: { ledger: { include: { members: true } } }
        });

        if (!expense) throw new NotFoundException('Expense not found');

        const isMember = expense.ledger.members.some(m => m.userId === userId);
        if (!isMember) throw new ForbiddenException('Access denied');

        // 2. Prepare update data
        const updateData: any = {};
        if (data.description) updateData.description = data.description;

        if (data.payerId) {
            const newPayer = expense.ledger.members.find(m => m.userId === data.payerId);
            if (!newPayer) throw new BadRequestException('New payer is not a member');
            updateData.payerId = newPayer.id;
        }

        const newAmount = data.amount !== undefined ? data.amount : Number(expense.amount);
        if (data.amount !== undefined) updateData.amount = data.amount;

        // 3. Handle Splits Logic
        // We update splits IF:
        // a) `splits` array is explicitly provided (Custom edit)
        // b) `amount` changed BUT no splits provided (Default to Equal recalculation)

        let newSplits = data.splits;

        // If amount changed but no splits provided, default to Equal
        if (data.amount !== undefined && !data.splits) {
            const splitAmount = newAmount / expense.ledger.members.length;
            newSplits = expense.ledger.members.map(m => ({
                userId: m.userId,
                amount: splitAmount
            }));
        }

        if (newSplits) {
            // Validate Sum
            const totalSplit = newSplits.reduce((sum, s) => sum + s.amount, 0);
            if (Math.abs(totalSplit - newAmount) > 0.01) {
                throw new BadRequestException(`Split amount ${totalSplit} does not match total ${newAmount}`);
            }

            // Transaction to atomic update
            return this.prisma.$transaction(async (tx) => {
                // Update Main Fields
                const updated = await tx.sharedExpense.update({
                    where: { id: expenseId },
                    data: {
                        ...updateData,
                        splits: {
                            deleteMany: {}, // Wipe old splits
                            create: newSplits!.map(s => {
                                const member = expense.ledger.members.find(m => m.userId === s.userId);
                                if (!member) throw new BadRequestException(`User ${s.userId} is not a member`);
                                return {
                                    memberId: member.id,
                                    amountOwed: s.amount
                                };
                            })
                        }
                    },
                    include: { splits: true, payer: { include: { user: true } } }
                });
                return updated;
            });
        }

        // Just simple update (Description/Payer only)
        return this.prisma.sharedExpense.update({
            where: { id: expenseId },
            data: updateData,
            include: { splits: true, payer: { include: { user: true } } }
        });
    }

    async delete(userId: string, expenseId: string) {
        // 1. Verify Access
        const expense = await this.prisma.sharedExpense.findUnique({
            where: { id: expenseId },
            include: { ledger: { include: { members: true } } }
        });

        if (!expense) throw new NotFoundException('Expense not found');

        // Check if user is creator
        if (expense.createdById && expense.createdById !== userId) {
            throw new ForbiddenException('Only the creator can delete this expense');
        }

        const member = expense.ledger.members.find(m => m.userId === userId);
        if (!member) throw new ForbiddenException('You are not a member of this group');

        return this.prisma.sharedExpense.update({
            where: { id: expenseId },
            data: { deletedAt: new Date() }
        });
    }
}
