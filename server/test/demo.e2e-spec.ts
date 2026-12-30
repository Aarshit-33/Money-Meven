import { PrismaClient } from '@prisma/client';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../../client/src/lib/demo-accounts';
import { DEMO_USER_IDS } from '../src/demo/demo-accounts';
import { startApp, TestUser } from './helpers';

const HOUR = 60 * 60 * 1000;

describe('Demo accounts', () => {
    let t: Awaited<ReturnType<typeof startApp>>;
    let db: PrismaClient;
    const login = async (email: string): Promise<TestUser> => {
        const res = await t.api('post', '/auth/login', null, { email, password: DEMO_PASSWORD }).expect(201);
        const body = res.body as { access_token: string; user: { id: string } };
        return { id: body.user.id, email, token: body.access_token };
    };
    const list = async <T>(user: TestUser, path: string) => (await t.api('get', path, user).expect(200)).body as T[];
    /** Makes the sample data look old, so the next login replaces it. */
    const expire = () => db.user.updateMany({ where: { id: { in: DEMO_USER_IDS } }, data: { createdAt: new Date(Date.now() - 2 * HOUR) } });

    beforeAll(async () => {
        t = await startApp();
        db = new PrismaClient();
        await expire();
    });
    afterAll(async () => {
        await db.$disconnect();
        await t.app.close();
    });

    it('fills the accounts once when several visitors arrive together', async () => {
        const users = await Promise.all(DEMO_ACCOUNTS.map((account) => login(account.email)));
        expect(new Set(users.map((user) => user.id)).size).toBe(4);
        expect(await list(users[0], '/wallets')).toHaveLength(3);
        expect(await list(users[0], '/group-ledgers')).toHaveLength(3);
    });

    it('has balances that match the transactions in every wallet', async () => {
        for (const account of DEMO_ACCOUNTS) {
            const user = await login(account.email);
            const entries = await list<{ walletId: string; type: string; amount: string; date: string }>(user, '/transactions');
            expect(entries.length).toBeGreaterThan(30);
            expect(entries.every((e) => new Date(e.date) <= new Date())).toBe(true);
            for (const wallet of await list<{ id: string; balance: string }>(user, '/wallets')) {
                const paise = entries
                    .filter((e) => e.walletId === wallet.id)
                    .reduce((sum, e) => sum + (['INCOME', 'TRANSFER_IN'].includes(e.type) ? 1 : -1) * Math.round(Number(e.amount) * 100), 0);
                expect(paise / 100).toBe(Number(wallet.balance));
                expect(paise).toBeGreaterThan(0);
            }
        }
    });

    it('has groups whose bills are fully shared and whose balances add up to zero', async () => {
        const user = await login('rahul@example.com');
        for (const group of await list<{ id: string; status: string }>(user, '/group-ledgers')) {
            const bills = await list<{ amount: string; splits: { amountOwed: string }[] }>(user, `/shared-expenses?ledgerId=${group.id}`);
            for (const bill of bills) {
                expect(bill.splits.reduce((sum, s) => sum + Math.round(Number(s.amountOwed) * 100), 0)).toBe(Math.round(Number(bill.amount) * 100));
            }
            const { balances } = (await t.api('get', `/settlements/balances?ledgerId=${group.id}`, user).expect(200)).body as { balances: { amount: number }[] };
            expect(balances.reduce((sum, b) => sum + Math.round(b.amount * 100), 0)).toBe(0);
            if (group.status === 'ARCHIVED') expect(balances.every((b) => b.amount === 0)).toBe(true);
        }
    });

    it('lets a visitor approve a payment, and starts fresh for visitors an hour later', async () => {
        const rahul = await login('rahul@example.com');
        const [wallet] = await list<{ id: string; balance: string }>(rahul, '/wallets');
        const [payment] = await list<{ id: string }>(rahul, '/settlements?status=PENDING');
        await t.api('patch', `/settlements/${payment.id}`, rahul, { status: 'APPROVED', walletId: wallet.id }).expect(200);
        const [latest] = await list<{ description: string }>(rahul, '/transactions?limit=1');
        expect(latest.description).toBe('Received from Aman Verma');
        await t.api('post', '/wallets', rahul, { name: 'Left by a visitor', type: 'CASH' }).expect(201);

        await login('rahul@example.com');
        expect(await list(rahul, '/wallets')).toHaveLength(4);

        await expire();
        await login('priya@example.com');
        // The old login and the old ids still work.
        const wallets = await list<{ id: string; balance: string }>(rahul, '/wallets');
        expect(wallets).toHaveLength(3);
        expect(wallets[0]).toMatchObject({ id: wallet.id, balance: wallet.balance });
        expect(await list(rahul, '/settlements?status=PENDING')).toHaveLength(1);
    });

    describe('and normal accounts never mix', () => {
        const newGroup = async (user: TestUser) =>
            ((await t.api('post', '/group-ledgers', user, { name: 'Lunch', type: 'EVENT' }).expect(201)).body as { id: string }).id;
        const add = (user: TestUser, groupId: string, email: string) => t.api('post', `/group-ledgers/${groupId}/members`, user, { email });

        it('refuses to add a demo account to a normal group, even for an example.com address', async () => {
            const king = await t.signUp('king');
            const groupId = await newGroup(king);
            const unknown = await add(king, groupId, 'nobody-has-this@example.com').expect(404);
            for (const account of DEMO_ACCOUNTS) {
                expect((await add(king, groupId, account.email.toUpperCase()).expect(404)).body).toEqual(unknown.body);
            }
            const friend = await t.signUp('friend');
            await add(king, groupId, friend.email).expect(201);
        });

        it('refuses to add a normal account to a demo group', async () => {
            const king = await t.signUp('king');
            const rahul = await login('rahul@example.com');
            const groupId = await newGroup(rahul);
            await add(rahul, groupId, king.email).expect(404);
            await add(rahul, groupId, 'sneha@example.com').expect(201);
            expect(await list(king, '/group-ledgers')).toHaveLength(0);
        });

        it('refuses bills, payments and wallets across the two', async () => {
            const king = await t.signUp('king');
            const rahul = await login('rahul@example.com');
            const kingsGroup = await newGroup(king);
            const [goa] = await list<{ id: string }>(rahul, '/group-ledgers');
            const { members } = (await t.api('get', `/group-ledgers/${goa.id}`, rahul).expect(200)).body as { members: { id: string }[] };
            const [wallet] = await list<{ id: string }>(rahul, '/wallets');

            await t.api('post', '/shared-expenses', king, { ledgerId: goa.id, amount: 10, description: 'x' }).expect(403);
            await t.api('post', '/shared-expenses', king, { ledgerId: kingsGroup, amount: 10, description: 'x', payerId: rahul.id }).expect(400);
            await t.api('post', '/shared-expenses', king, { ledgerId: kingsGroup, amount: 10, description: 'x', splits: [{ userId: rahul.id, amount: 10 }] }).expect(400);
            await t.api('post', '/settlements', king, { ledgerId: goa.id, payeeId: members[0].id, amount: 10 }).expect(403);
            await t.api('post', '/settlements', king, { ledgerId: kingsGroup, payeeId: members[0].id, amount: 10 }).expect(400);
            await t.api('post', '/transactions', king, { walletId: wallet.id, type: 'EXPENSE', amount: 10 }).expect(403);
        });

        it('renews the sample data without touching a normal account', async () => {
            const king = await t.signUp('king');
            const wallet = (await t.api('post', '/wallets', king, { name: 'Mine', type: 'CASH' }).expect(201)).body as { id: string };
            await t.api('post', '/transactions', king, { walletId: wallet.id, type: 'INCOME', amount: 500 }).expect(201);
            const groupId = await newGroup(king);
            await t.api('post', '/shared-expenses', king, { ledgerId: groupId, amount: 120, description: 'Lunch', walletId: wallet.id }).expect(201);
            const everything = async () => [
                await list(king, '/wallets'), await list(king, '/transactions'), await list(king, '/group-ledgers'), await list(king, `/shared-expenses?ledgerId=${groupId}`),
            ];
            const before = await everything();

            await expire();
            const rahul = await login('rahul@example.com');
            expect(await list(rahul, '/group-ledgers')).toHaveLength(3);
            expect(await everything()).toEqual(before);
        });
    });

    it('does not let anyone sign up in place of a demo account', async () => {
        const data = { email: 'Rahul@Example.com', username: 'someone.else', password: 'correct-horse' };
        await t.api('post', '/auth/signup', null, data).expect(409);
        await t.api('post', '/auth/signup', null, { ...data, email: `x${Date.now()}@example.com`, username: 'rahul.demo' }).expect(409);
    });

    it('does not let a visitor rename the account or change its password', async () => {
        const rahul = await login('rahul@example.com');
        await t.api('patch', '/users/me', rahul, { name: 'Someone' }).expect(403);
        await t.api('post', '/users/me/password', rahul, { currentPassword: DEMO_PASSWORD, newPassword: 'brand-new-pass' }).expect(403);
        await login('rahul@example.com');
    });
});

describe('Behind Vercel', () => {
    it('counts login attempts per visitor, not for everyone together', async () => {
        const before = process.env.AUTH_ATTEMPTS_PER_MINUTE;
        process.env.AUTH_ATTEMPTS_PER_MINUTE = '1';
        process.env.VERCEL = '1';
        const t = await startApp();
        try {
            const attempt = async (address: string) =>
                (await t.api('post', '/auth/login', null, { email: 'a@example.com', password: 'wrong' }).set('X-Forwarded-For', address)).status;
            expect([await attempt('203.0.113.1'), await attempt('203.0.113.1'), await attempt('203.0.113.2')]).toEqual([401, 429, 401]);
        } finally {
            process.env.AUTH_ATTEMPTS_PER_MINUTE = before;
            delete process.env.VERCEL;
            await t.app.close();
        }
    });
});
