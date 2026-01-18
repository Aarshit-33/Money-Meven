import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SettlementStatus } from '@prisma/client';

@Injectable()
export class SettlementsService {
    constructor(private prisma: PrismaService) { }

    async create(userId: string, data: { ledgerId: string; payeeId: string; amount: number }) {
        // 1. Verify Membership
        const payer = await this.prisma.ledgerMember.findUnique({
            where: { ledgerId_userId: { ledgerId: data.ledgerId, userId } }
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
        return this.prisma.settlement.create({
            data: {
                ledgerId: data.ledgerId,
                payerId: payer.id,
                payeeId: data.payeeId,
                amount: data.amount,
                status: 'PENDING',
            }
        });
    }

    async findAll(userId: string, ledgerId?: string) {
        if (ledgerId) {
            // Verify access
            const member = await this.prisma.ledgerMember.findUnique({
                where: { ledgerId_userId: { ledgerId, userId } }
            });
            if (!member) throw new ForbiddenException('Access denied');

            return this.prisma.settlement.findMany({
                where: { ledgerId },
                include: {
                    ledger: { select: { name: true } },
                    payer: { include: { user: { select: { name: true } } } },
                    payee: { include: { user: { select: { name: true } } } }
                },
                orderBy: { createdAt: 'desc' }
            });
        }

        // Global view: settlements where user is payer or payee
        // We need to fetch the LedgerMember IDs for this user first or join?
        // Easier to find settlements where payer.userId = userId OR payee.userId = userId.
        // But schema links to LedgerMember.

        return this.prisma.settlement.findMany({
            where: {
                OR: [
                    { payer: { userId } },
                    { payee: { userId } }
                ]
            },
            include: {
                ledger: { select: { name: true } },
                payer: { include: { user: { select: { name: true } } } },
                payee: { include: { user: { select: { name: true } } } }
            },
            orderBy: { createdAt: 'desc' }
        });
    }

    async updateStatus(userId: string, id: string, status: SettlementStatus) {
        const settlement = await this.prisma.settlement.findUnique({
            where: { id },
            include: { payee: true }
        });

        if (!settlement) throw new NotFoundException('Settlement not found');

        // Only Payee can change status (Approve/Reject)
        if (settlement.payee.userId !== userId) {
            throw new ForbiddenException('Only the payee can update the settlement status');
        }

        return this.prisma.settlement.update({
            where: { id },
            data: { status }
        });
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

        const balances = new Map<string, number>();
        const memberInfo = new Map<string, any>();

        // Initialize balances
        ledger.members.forEach(m => {
            balances.set(m.id, 0);
            memberInfo.set(m.id, m.user);
        });

        // 1. Process Expenses
        const expenses = await this.prisma.sharedExpense.findMany({
            where: {
                ledgerId,
                deletedAt: null
            },
            include: { splits: true }
        });

        for (const expense of expenses) {
            // Payer gets credit for full amount
            const currentPayerBalance = balances.get(expense.payerId) || 0;
            balances.set(expense.payerId, currentPayerBalance + Number(expense.amount));

            // Subtract splits
            for (const split of expense.splits) {
                const currentMemberBalance = balances.get(split.memberId) || 0;
                balances.set(split.memberId, currentMemberBalance - Number(split.amountOwed));
            }
        }

        // 2. Process Settlements
        const settlements = await this.prisma.settlement.findMany({
            where: { ledgerId, status: 'APPROVED' } // Only count approved settlements
        });

        for (const settlement of settlements) {
            // Payer (Debtor) pays money -> Debt reduces -> Balance increases (moves towards 0 or positive)
            const payerBal = balances.get(settlement.payerId) || 0;
            balances.set(settlement.payerId, payerBal + Number(settlement.amount));

            // Payee (Creditor) receives money -> Credit reduces -> Balance decreases (moves towards 0)
            const payeeBal = balances.get(settlement.payeeId) || 0;
            balances.set(settlement.payeeId, payeeBal - Number(settlement.amount));
        }

        // 3. Calculate Suggested Payments (Debt Simplification)
        const debtors: { id: string; amount: number }[] = [];
        const creditors: { id: string; amount: number }[] = [];

        balances.forEach((amount, memberId) => {
            if (amount < -0.01) debtors.push({ id: memberId, amount });
            if (amount > 0.01) creditors.push({ id: memberId, amount });
        });

        // Sort by amount magnitude (descending) to optimize match-making
        debtors.sort((a, b) => a.amount - b.amount);    // Start with biggest debtor (most negative)
        creditors.sort((a, b) => b.amount - a.amount);  // Start with biggest creditor (most positive)

        const suggestedPayments: { fromId: string; toId: string; amount: number; fromUser: any; toUser: any }[] = [];

        let i = 0; // debtor index
        let j = 0; // creditor index

        while (i < debtors.length && j < creditors.length) {
            const debtor = debtors[i];
            const creditor = creditors[j];

            // The amount that can be settled is the minimum of what debtor owes and what creditor is owed
            const amountToSettle = Math.min(Math.abs(debtor.amount), creditor.amount);

            // Record payment
            suggestedPayments.push({
                fromId: debtor.id,
                toId: creditor.id,
                amount: Number(amountToSettle.toFixed(2)),
                fromUser: memberInfo.get(debtor.id),
                toUser: memberInfo.get(creditor.id)
            });

            // Update remaining amounts
            debtor.amount += amountToSettle;
            creditor.amount -= amountToSettle;

            // If settled (close to 0), move to next person
            if (Math.abs(debtor.amount) < 0.01) i++;
            if (Math.abs(creditor.amount) < 0.01) j++;
        }

        const balanceList = Array.from(balances.entries()).map(([memberId, amount]) => ({
            memberId,
            user: memberInfo.get(memberId),
            amount
        }));

        return { balances: balanceList, suggestedPayments };
    }
}
