import { Prisma } from '@prisma/client';
import { toCents } from '../common/money';

type Amount = Prisma.Decimal | number;

export interface ExpenseForBalance {
    payerId: string;
    amount: Amount;
    splits: { memberId: string; amountOwed: Amount }[];
}

export interface SettlementForBalance {
    payerId: string;
    payeeId: string;
    amount: Amount;
}

/** Balance of each member in cents. Above zero: the group owes them. Below zero: they owe the group. */
export function calculateBalances(memberIds: string[], expenses: ExpenseForBalance[], settlements: SettlementForBalance[]): Map<string, number> {
    const balances = new Map(memberIds.map((id) => [id, 0]));
    const add = (id: string, cents: number) => balances.set(id, (balances.get(id) ?? 0) + cents);

    for (const expense of expenses) {
        add(expense.payerId, toCents(expense.amount));
        for (const split of expense.splits) {
            add(split.memberId, -toCents(split.amountOwed));
        }
    }
    for (const settlement of settlements) {
        add(settlement.payerId, toCents(settlement.amount));
        add(settlement.payeeId, -toCents(settlement.amount));
    }
    return balances;
}

/**
 * Turns balances into a short list of payments: the person who owes the most
 * pays the person who is owed the most, until nothing is left.
 * With n people this never needs more than n - 1 payments.
 */
export function suggestPayments(balances: Map<string, number>) {
    const entries = [...balances].map(([id, cents]) => ({ id, cents }));
    const debtors = entries.filter((e) => e.cents < 0).sort((a, b) => a.cents - b.cents);
    const creditors = entries.filter((e) => e.cents > 0).sort((a, b) => b.cents - a.cents);

    const payments: { fromId: string; toId: string; cents: number }[] = [];
    let d = 0;
    let c = 0;
    while (d < debtors.length && c < creditors.length) {
        const cents = Math.min(-debtors[d].cents, creditors[c].cents);
        payments.push({ fromId: debtors[d].id, toId: creditors[c].id, cents });
        debtors[d].cents += cents;
        creditors[c].cents -= cents;
        if (debtors[d].cents === 0) d++;
        if (creditors[c].cents === 0) c++;
    }
    return payments;
}
