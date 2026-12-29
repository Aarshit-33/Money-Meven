import { calculateBalances, suggestPayments } from './balances';

describe('calculateBalances', () => {
    it('credits the payer, charges each share and counts settlements', () => {
        const expenses = [
            {
                payerId: 'ann',
                amount: 100,
                splits: [
                    { memberId: 'ann', amountOwed: 33.34 },
                    { memberId: 'bob', amountOwed: 33.33 },
                    { memberId: 'cat', amountOwed: 33.33 },
                ],
            },
        ];
        const settlements = [{ payerId: 'bob', payeeId: 'ann', amount: 33.33 }];

        const balances = calculateBalances(['ann', 'bob', 'cat'], expenses, settlements);

        expect(Object.fromEntries(balances)).toEqual({ ann: 3333, bob: 0, cat: -3333 });
    });
});

describe('suggestPayments', () => {
    it('settles everyone with at most n - 1 payments', () => {
        const start = { a: 7000, b: -2500, c: 1000, d: -4500, e: -1000 };

        const payments = suggestPayments(new Map(Object.entries(start)));

        const after: Record<string, number> = { ...start };
        for (const p of payments) {
            after[p.fromId] += p.cents;
            after[p.toId] -= p.cents;
        }
        expect(Object.values(after).every((cents) => cents === 0)).toBe(true);
        expect(payments.length).toBeLessThanOrEqual(4);
        expect(payments.every((p) => p.cents > 0)).toBe(true);
    });

    it('suggests nothing when everyone is even', () => {
        expect(suggestPayments(new Map([['a', 0], ['b', 0]]))).toEqual([]);
    });
});
