import { Prisma } from '@prisma/client';
import { fromCents, splitEqually, toCents } from './money';

describe('toCents', () => {
    it.each([
        ['19.99', 1999],
        [0.1 + 0.2, 30],
        [new Prisma.Decimal('9999999999.99'), 999999999999],
    ])('turns %s into %i', (amount, cents) => {
        expect(toCents(amount)).toBe(cents);
        expect(fromCents(cents).toFixed(2)).toBe(new Prisma.Decimal(amount).toFixed(2));
    });
});

describe('splitEqually', () => {
    it('gives the leftover cent to the first person', () => {
        expect(splitEqually(10000, 3)).toEqual([3334, 3333, 3333]);
    });

    it('always adds up to the total, with shares at most one cent apart', () => {
        for (const total of [1, 2, 99, 100, 10001, 123457]) {
            for (let people = 1; people <= 12; people++) {
                const shares = splitEqually(total, people);
                expect(shares.reduce((a, b) => a + b, 0)).toBe(total);
                expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
            }
        }
    });
});
