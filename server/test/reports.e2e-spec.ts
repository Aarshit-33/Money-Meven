import { PrismaService } from '../src/prisma/prisma.service';
import { startApp, TestUser } from './helpers';

interface Summary {
    months: { month: string; income: string; expense: string }[];
    categories: { month: string; category: string; amount: string }[];
}

/** Year and month right now in India, moved back by some months. */
function indianMonth(monthsAgo = 0) {
    const [year, month] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date()).split('-').map(Number);
    const start = new Date(Date.UTC(year, month - 1 - monthsAgo, 1));
    return { key: start.toISOString().slice(0, 7), start };
}

describe('Reports', () => {
    let t: Awaited<ReturnType<typeof startApp>>;
    let user: TestUser;
    let wallet: string;
    beforeAll(async () => { t = await startApp(); });
    afterAll(() => t.app.close());
    beforeEach(async () => {
        user = await t.signUp();
        wallet = ((await t.api('post', '/wallets', user, { name: 'Card', type: 'CREDIT_CARD' }).expect(201)).body as { id: string }).id;
    });

    const add = async (type: string, amount: number, category?: string, date?: Date) => {
        const { id } = (await t.api('post', '/transactions', user, { walletId: wallet, type, amount, category }).expect(201)).body as { id: string };
        if (date) await t.app.get(PrismaService).walletTransaction.update({ where: { id }, data: { date } });
        return id;
    };
    const summary = async (query: string, who = user) => (await t.api('get', `/reports/summary?${query}`, who).expect(200)).body as Summary;

    it('never adds different currencies together', async () => {
        await add('EXPENSE', 100);
        const dollars = ((await t.api('post', '/wallets', user, { name: 'Dollars', type: 'CASH', currency: 'USD' }).expect(201)).body as { id: string }).id;
        await t.api('post', '/transactions', user, { walletId: dollars, type: 'EXPENSE', amount: 7 }).expect(201);
        expect((await summary('months=1')).months[0].expense).toBe('100');
        expect((await summary('months=1&currency=USD')).months[0].expense).toBe('7');
    });

    it('adds up each month and category, and ignores deleted transactions', async () => {
        await add('INCOME', 1000, 'Salary');
        await add('EXPENSE', 0.1, 'Food');
        await add('EXPENSE', 0.2, 'Food');
        await add('EXPENSE', 50, '  ');
        await t.api('delete', `/transactions/${await add('EXPENSE', 999, 'Food')}`, user).expect(200);

        const month = indianMonth().key;
        const result = await summary('months=2&timezone=Asia/Kolkata');

        expect(result.months).toEqual([
            { month: indianMonth(1).key, income: '0', expense: '0' },
            { month, income: '1000', expense: '50.3' },
        ]);
        expect(result.categories).toEqual([
            { month, category: 'Uncategorised', amount: '50' },
            { month, category: 'Food', amount: '0.3' },
        ]);
    });

    it("uses the user's own time zone at the edge of a month", async () => {
        // 00:30 on the 1st in India is still 19:00 on the last day of the previous month in UTC.
        const { key, start } = indianMonth();
        await add('EXPENSE', 70, 'Taxi', new Date(start.getTime() - 5 * 60 * 60 * 1000));

        const spent = (s: Summary, month: string) => s.months.find((m) => m.month === month)?.expense;
        expect(spent(await summary('months=3&timezone=Asia/Kolkata'), key)).toBe('70');
        expect(spent(await summary('months=3&timezone=UTC'), indianMonth(1).key)).toBe('70');
    });

    it('keeps the same month of different years apart', async () => {
        const lastYear = indianMonth(12);
        await add('EXPENSE', 10);
        await add('EXPENSE', 90, undefined, new Date(lastYear.start.getTime() + 10 * 24 * 60 * 60 * 1000));

        const { months } = await summary('months=13&timezone=Asia/Kolkata');
        expect(months).toHaveLength(13);
        expect([months[0], months[12]]).toMatchObject([
            { month: lastYear.key, expense: '90' },
            { month: indianMonth().key, expense: '10' },
        ]);
    });

    it("never includes another user's money", async () => {
        await add('EXPENSE', 40, 'Food');
        const stranger = await t.signUp('stranger');
        const result = await summary('months=1', stranger);
        expect(result.months).toMatchObject([{ income: '0', expense: '0' }]);
        expect(result.categories).toEqual([]);
    });

    it('refuses bad options and logged-out visitors', async () => {
        for (const query of ['months=0', 'months=25', 'months=abc', 'timezone=Mars/Base']) {
            await t.api('get', `/reports/summary?${query}`, user).expect(400);
        }
        await t.api('get', '/reports/summary').expect(401);
    });
});
