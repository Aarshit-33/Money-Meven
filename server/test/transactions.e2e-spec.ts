import { startApp, TestUser } from './helpers';

describe('Wallets and transactions', () => {
    let t: Awaited<ReturnType<typeof startApp>>;
    let user: TestUser;
    beforeAll(async () => { t = await startApp(); });
    beforeEach(async () => { user = await t.signUp(); });
    afterAll(() => t.app.close());

    const newWallet = async () => {
        const res = await t.api('post', '/wallets', user, { name: 'Cash', type: 'CASH' }).expect(201);
        return (res.body as { id: string }).id;
    };
    const balance = async (id: string) => Number(((await t.api('get', `/wallets/${id}`, user).expect(200)).body as { balance: string }).balance);
    const add = async (walletId: string, type: string, amount: number) => {
        const res = await t.api('post', '/transactions', user, { walletId, type, amount }).expect(201);
        return (res.body as { id: string }).id;
    };

    it('counts every one of 20 deposits made at the same time', async () => {
        const wallet = await newWallet();
        await Promise.all(Array.from({ length: 20 }, () => add(wallet, 'INCOME', 10)));
        expect(await balance(wallet)).toBe(200);
    });

    it('gives the money back only once, even for five deletes at the same time', async () => {
        const wallet = await newWallet();
        await add(wallet, 'INCOME', 100);
        const lunch = await add(wallet, 'EXPENSE', 30);

        const results = await Promise.all([1, 2, 3, 4, 5].map(() => t.api('delete', `/transactions/${lunch}`, user)));

        expect(results.map((r) => r.status).sort()).toEqual([200, 404, 404, 404, 404]);
        expect(await balance(wallet)).toBe(100);
    });

    it('hides deleted transactions and refuses to edit them', async () => {
        const wallet = await newWallet();
        const id = await add(wallet, 'EXPENSE', 30);
        await t.api('delete', `/transactions/${id}`, user).expect(200);

        await t.api('get', '/transactions', user).expect(200, []);
        await t.api('get', `/transactions?walletId=${wallet}`, user).expect(200, []);
        await t.api('patch', `/transactions/${id}`, user, { amount: 5 }).expect(404);
        expect(await balance(wallet)).toBe(0);
    });

    it('moves a transaction to another wallet', async () => {
        const [from, to] = [await newWallet(), await newWallet()];
        const id = await add(from, 'INCOME', 50);
        await t.api('patch', `/transactions/${id}`, user, { walletId: to, type: 'EXPENSE', amount: 20.5 }).expect(200);
        expect([await balance(from), await balance(to)]).toEqual([0, -20.5]);
    });

    it('keeps balances right when edits and moves happen at the same time', async () => {
        const [a, b] = [await newWallet(), await newWallet()];
        const [one, two] = [await add(a, 'INCOME', 10), await add(b, 'INCOME', 10)];

        const edits = [5, 6, 7, 8].flatMap((amount) => [
            t.api('patch', `/transactions/${one}`, user, { walletId: amount % 2 ? a : b, amount }),
            t.api('patch', `/transactions/${two}`, user, { walletId: amount % 2 ? b : a, amount }),
        ]);
        expect((await Promise.all(edits)).every((r) => r.status === 200)).toBe(true);

        const list = (await t.api('get', '/transactions', user).expect(200)).body as { walletId: string; amount: string }[];
        for (const wallet of [a, b]) {
            const expected = list.filter((x) => x.walletId === wallet).reduce((sum, x) => sum + Number(x.amount), 0);
            expect(await balance(wallet)).toBe(expected);
        }
    });

    it('records and moves the day something happened', async () => {
        const wallet = await newWallet();
        await add(wallet, 'INCOME', 10);
        const body = { walletId: wallet, type: 'EXPENSE', amount: 5, date: '2026-03-10T18:45:00.000Z' };
        const { id } = (await t.api('post', '/transactions', user, body).expect(201)).body as { id: string };
        const dates = async () => ((await t.api('get', '/transactions?type=EXPENSE', user).expect(200)).body as { date: string }[]).map((x) => x.date);
        expect(await dates()).toEqual([body.date]);

        await t.api('patch', `/transactions/${id}`, user, { amount: 6 }).expect(200);
        expect(await dates()).toEqual([body.date]);
        await t.api('patch', `/transactions/${id}`, user, { date: '2025-12-31T10:00:00.000Z' }).expect(200);
        expect(await dates()).toEqual(['2025-12-31T10:00:00.000Z']);
        expect(await balance(wallet)).toBe(4);
    });

    it.each([null, 'yesterday', '1999-12-31T00:00:00Z', new Date(Date.now() + 3 * 86_400_000).toISOString()])('rejects the date %p', async (date) => {
        const wallet = await newWallet();
        await t.api('post', '/transactions', user, { walletId: wallet, type: 'INCOME', amount: 10, date }).expect(400);
        const id = await add(wallet, 'INCOME', 10);
        await t.api('patch', `/transactions/${id}`, user, { date }).expect(400);
    });

    it.each([-50, 0, 0.001, 'abc', 1e20, null, undefined])('rejects the amount %p', async (amount) => {
        const wallet = await newWallet();
        await t.api('post', '/transactions', user, { walletId: wallet, type: 'INCOME', amount }).expect(400);
        const id = await add(wallet, 'INCOME', 10);
        if (amount !== undefined) await t.api('patch', `/transactions/${id}`, user, { amount }).expect(400);
        expect(await balance(wallet)).toBe(10);
    });

    it('does not let anyone set their own balance or an unknown wallet type', async () => {
        await t.api('post', '/wallets', user, { name: 'Rich', type: 'CASH', balance: 999999 }).expect(400);
        await t.api('post', '/wallets', user, { name: 'Card', type: 'NOPE' }).expect(400);
    });

    it('returns pages that never repeat or skip a row', async () => {
        const wallet = await newWallet();
        const ids = await Promise.all(Array.from({ length: 7 }, () => add(wallet, 'INCOME', 1)));

        const seen: string[] = [];
        for (const offset of [0, 3, 6]) {
            const res = await t.api('get', `/transactions?limit=3&offset=${offset}`, user).expect(200);
            expect(res.headers['x-total-count']).toBe('7');
            seen.push(...(res.body as { id: string }[]).map((x) => x.id));
        }
        expect(seen).toHaveLength(7);
        expect([...seen].sort()).toEqual([...ids].sort());
        await t.api('get', '/transactions?limit=101', user).expect(400);
    });

    it('filters by wallet, type and text', async () => {
        const [a, b] = [await newWallet(), await newWallet()];
        for (const [walletId, type, description, category] of [
            [a, 'EXPENSE', 'Lunch', 'Food'],
            [a, 'INCOME', 'Salary', 'Work'],
            [b, 'EXPENSE', 'Bus', 'Travel'],
        ]) {
            await t.api('post', '/transactions', user, { walletId, type, amount: 5, description, category }).expect(201);
        }
        const find = async (query: string) =>
            ((await t.api('get', `/transactions?${query}`, user).expect(200)).body as { description: string }[]).map((x) => x.description).sort();

        expect(await find('type=EXPENSE')).toEqual(['Bus', 'Lunch']);
        expect(await find(`walletId=${a}`)).toEqual(['Lunch', 'Salary']);
        expect(await find('search=lUN')).toEqual(['Lunch']);
        expect(await find('search=travel')).toEqual(['Bus']);
        expect(await find(`walletId=${a}&type=EXPENSE&search=salary`)).toEqual([]);
        await t.api('get', '/transactions?type=NOPE', user).expect(400);
    });

    it('keeps strangers out', async () => {
        const wallet = await newWallet();
        const id = await add(wallet, 'INCOME', 10);
        const stranger = await t.signUp('stranger');

        await t.api('get', `/wallets/${wallet}`, stranger).expect(404);
        await t.api('get', `/transactions?walletId=${wallet}`, stranger).expect(403);
        await t.api('post', '/transactions', stranger, { walletId: wallet, type: 'EXPENSE', amount: 5 }).expect(403);
        await t.api('patch', `/transactions/${id}`, stranger, { amount: 1 }).expect(403);
        await t.api('delete', `/transactions/${id}`, stranger).expect(403);
        expect(await balance(wallet)).toBe(10);
    });
});
