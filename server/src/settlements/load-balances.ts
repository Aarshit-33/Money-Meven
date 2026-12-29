import { Prisma } from '@prisma/client';
import { calculateBalances } from './balances';

/** Balance of each member in cents. Only approved settlements count. */
export async function loadBalances(db: Prisma.TransactionClient, ledgerId: string): Promise<Map<string, number>> {
    const [members, expenses, settlements] = await Promise.all([
        db.ledgerMember.findMany({ where: { ledgerId }, select: { id: true } }),
        db.sharedExpense.findMany({ where: { ledgerId, deletedAt: null }, include: { splits: true } }),
        db.settlement.findMany({ where: { ledgerId, status: 'APPROVED' } }),
    ]);
    return calculateBalances(members.map((m) => m.id), expenses, settlements);
}
