import { startApp, TestUser } from './helpers';

interface Wallet { id: string; name: string; balance: string; archivedAt: string | null }

describe('Renaming and deleting', () => {
    let t: Awaited<ReturnType<typeof startApp>>;
    let ann: TestUser, bob: TestUser, stranger: TestUser;
    beforeAll(async () => { t = await startApp(); });
    beforeEach(async () => { [ann, bob, stranger] = await Promise.all(['ann', 'bob', 'stranger'].map((n) => t.signUp(n))); });
    afterAll(() => t.app.close());

    const idOf = (res: { body: unknown }) => (res.body as { id: string }).id;
    const newWallet = async (user: TestUser, amount = 0, currency = 'INR') => {
        const id = idOf(await t.api('post', '/wallets', user, { name: 'Bank', type: 'BANK', currency }).expect(201));
        if (amount) await t.api('post', '/transactions', user, { walletId: id, type: amount > 0 ? 'INCOME' : 'EXPENSE', amount: Math.abs(amount) }).expect(201);
        return id;
    };
    const wallet = async (user: TestUser, id: string) => (await t.api('get', `/wallets/${id}`, user).expect(200)).body as Wallet;
    const balance = async (user: TestUser, id: string) => Number((await wallet(user, id)).balance);
    const removeWallet = (user: TestUser, id: string, moveTo?: string) => t.api('delete', `/wallets/${id}${moveTo ? `?moveTo=${moveTo}` : ''}`, user);

    /** Ann is the admin, Bob is a member. */
    const newGroup = async () => {
        const id = idOf(await t.api('post', '/group-ledgers', ann, { name: 'Trip', type: 'TRIP' }).expect(201));
        await t.api('post', `/group-ledgers/${id}/members`, ann, { email: bob.email }).expect(201);
        return id;
    };
    const load = async (id: string) => (await t.api('get', `/group-ledgers/${id}`, ann).expect(200)).body as { name: string; status: string; members: { id: string; userId: string }[] };
    const addBill = (user: TestUser, ledgerId: string, body: object = {}) => t.api('post', '/shared-expenses', user, { ledgerId, description: 'Dinner', amount: 100, ...body });
    const payAnn = async (ledgerId: string, amount: number, walletId?: string) => {
        const payeeId = (await load(ledgerId)).members.find((m) => m.userId === ann.id)!.id;
        return t.api('post', '/settlements', bob, { ledgerId, payeeId, amount, walletId });
    };
    const answer = (id: string, status = 'APPROVED') => t.api('patch', `/settlements/${id}`, ann, { status });
    const removeGroup = (user: TestUser, id: string) => t.api('delete', `/group-ledgers/${id}`, user);

    describe('wallets', () => {
        it('lets only the owner rename, delete or restore', async () => {
            const id = await newWallet(ann);
            await t.api('patch', `/wallets/${id}`, bob, { name: 'Mine' }).expect(404);
            await removeWallet(bob, id).expect(404);
            await t.api('post', `/wallets/${id}/restore`, bob).expect(404);
            await t.api('patch', `/wallets/${id}`, ann, { name: '' }).expect(400);
            await t.api('patch', `/wallets/${id}`, ann, { name: 'Savings' }).expect(200);
            expect(await wallet(ann, id)).toMatchObject({ name: 'Savings', archivedAt: null });
        });

        it('never changes the currency or the balance through a rename', async () => {
            const id = await newWallet(ann, 50);
            await t.api('patch', `/wallets/${id}`, ann, { name: 'Savings', currency: 'USD', balance: 9999 });
            expect(await wallet(ann, id)).toMatchObject({ currency: 'INR', balance: '50' });
        });

        it('deletes an unused wallet for good', async () => {
            const id = await newWallet(ann);
            expect((await removeWallet(ann, id).expect(200)).body).toEqual({ result: 'DELETED' });
            await t.api('get', `/wallets/${id}`, ann).expect(404);
        });

        it.each([[300, 1300], [-300, 700]])('moves a balance of %p to another wallet and keeps the history', async (amount, expected) => {
            const [old, other] = [await newWallet(ann, amount), await newWallet(ann, 1000)];
            const reports = async () => (await t.api('get', '/reports/summary?months=1', ann).expect(200)).body as object;
            const before = await reports();

            await removeWallet(ann, old).expect(409);
            expect((await removeWallet(ann, old, other).expect(200)).body).toEqual({ result: 'ARCHIVED' });

            expect([await balance(ann, old), await balance(ann, other)]).toEqual([0, expected]);
            expect((await wallet(ann, old)).archivedAt).not.toBeNull();
            expect((await t.api('get', `/transactions?walletId=${old}`, ann).expect(200)).body).toHaveLength(2);
            expect(await reports()).toEqual(before);

            const moved = ((await t.api('get', `/transactions?walletId=${other}`, ann).expect(200)).body as { id: string; type: string }[]).find((x) => x.type.startsWith('TRANSFER'))!;
            await t.api('patch', `/transactions/${moved.id}`, ann, { amount: 1 }).expect(409);
            await t.api('delete', `/transactions/${moved.id}`, ann).expect(409);
        });

        it('refuses a wrong place for the balance, and then changes nothing', async () => {
            const [old, dollars, bobs, archived] = [await newWallet(ann, 300), await newWallet(ann, 0, 'USD'), await newWallet(bob), await newWallet(ann, 5)];
            await removeWallet(ann, archived, old).expect(200);
            await removeWallet(ann, old, old).expect(400);
            await removeWallet(ann, old, dollars).expect(400);
            await removeWallet(ann, old, bobs).expect(403);
            await removeWallet(ann, old, 'unknown').expect(404);
            await removeWallet(ann, old, archived).expect(409);
            expect(await wallet(ann, old)).toMatchObject({ balance: '305', archivedAt: null });
            expect([await balance(ann, dollars), await balance(bob, bobs), await balance(ann, archived)]).toEqual([0, 0, 0]);
        });

        it('locks an archived wallet until it is restored', async () => {
            const [old, other] = [await newWallet(ann, 300), await newWallet(ann)];
            const [entry] = (await t.api('get', `/transactions?walletId=${old}`, ann).expect(200)).body as { id: string }[];
            await removeWallet(ann, old, other).expect(200);

            const add = () => t.api('post', '/transactions', ann, { walletId: old, type: 'INCOME', amount: 10 });
            await add().expect(409);
            await t.api('patch', `/transactions/${entry.id}`, ann, { amount: 1 }).expect(409);
            await t.api('patch', `/transactions/${entry.id}`, ann, { walletId: other }).expect(409);
            await t.api('delete', `/transactions/${entry.id}`, ann).expect(409);
            await removeWallet(ann, old).expect(409);
            expect([await balance(ann, old), await balance(ann, other)]).toEqual([0, 300]);

            await t.api('post', `/wallets/${old}/restore`, ann).expect(200);
            await add().expect(201);
            expect(await balance(ann, old)).toBe(10);
        });

        it('asks to restore the wallet before a bill paid from it changes the balance', async () => {
            const [ledgerId, old, other] = [await newGroup(), await newWallet(ann, 500), await newWallet(ann)];
            const bill = idOf(await addBill(ann, ledgerId, { walletId: old }).expect(201));
            await removeWallet(ann, old, other).expect(200);

            const edit = (body: object) => t.api('patch', `/shared-expenses/${bill}`, ann, body);
            await edit({ amount: 60 }).expect(409);
            await edit({ walletId: other }).expect(409);
            await edit({ payerId: bob.id }).expect(409);
            await t.api('delete', `/shared-expenses/${bill}`, ann).expect(409);
            await edit({ description: 'Hotel' }).expect(200);
            expect((await t.api('get', `/transactions?walletId=${old}&type=EXPENSE`, ann).expect(200)).body).toMatchObject([{ description: 'Hotel', amount: '100' }]);
            await addBill(ann, ledgerId, { walletId: old }).expect(409);
            expect([await balance(ann, old), await balance(ann, other)]).toEqual([0, 400]);

            await t.api('post', `/wallets/${old}/restore`, ann).expect(200);
            await edit({ amount: 60 }).expect(200);
            expect(await balance(ann, old)).toBe(40);
        });

        it('waits for a pending payment, and an archived wallet can not pay or receive', async () => {
            const [ledgerId, bobs, anns] = [await newGroup(), await newWallet(bob), await newWallet(ann, 5)];
            await addBill(ann, ledgerId).expect(201);
            const payment = idOf(await payAnn(ledgerId, 20, bobs));
            await removeWallet(bob, bobs).expect(409);
            await answer(payment, 'REJECTED').expect(200);
            expect((await removeWallet(bob, bobs).expect(200)).body).toEqual({ result: 'ARCHIVED' });

            expect((await payAnn(ledgerId, 20, bobs)).status).toBe(409);
            const next = idOf(await payAnn(ledgerId, 20));
            await removeWallet(ann, anns, await newWallet(ann)).expect(200);
            await t.api('patch', `/settlements/${next}`, ann, { status: 'APPROVED', walletId: anns }).expect(409);
            await answer(next).expect(200);
        });

        it('never loses money when entries arrive while it is being archived', async () => {
            const [old, other] = [await newWallet(ann, 100), await newWallet(ann)];
            const add = () => t.api('post', '/transactions', ann, { walletId: old, type: 'INCOME', amount: 10 });
            const [removed, ...added] = await Promise.all([removeWallet(ann, old, other), ...Array.from({ length: 8 }, add)]);
            expect(removed.status).toBe(200);
            const saved = added.filter((r) => r.status === 201).length;
            expect(added.every((r) => [201, 409].includes(r.status))).toBe(true);
            expect([await balance(ann, old), await balance(ann, other)]).toEqual([0, 100 + saved * 10]);
        });

        it('removes a wallet only once when asked several times together', async () => {
            const [old, other] = [await newWallet(ann, 100), await newWallet(ann)];
            const results = await Promise.all([1, 2, 3, 4].map(() => removeWallet(ann, old, other)));
            expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
            expect(await balance(ann, other)).toBe(100);
        });
    });

    describe('groups', () => {
        it('lets only the admin rename, delete or reopen', async () => {
            const id = await newGroup();
            for (const user of [bob, stranger]) {
                await t.api('patch', `/group-ledgers/${id}`, user, { name: 'Mine' }).expect(403);
                await removeGroup(user, id).expect(403);
                await t.api('post', `/group-ledgers/${id}/reopen`, user).expect(403);
            }
            await t.api('patch', `/group-ledgers/${id}`, ann, { name: ' '.repeat(101) }).expect(400);
            await t.api('patch', `/group-ledgers/${id}`, ann, { name: 'Goa' }).expect(200);
            expect(await load(id)).toMatchObject({ name: 'Goa', status: 'ACTIVE' });
        });

        it('deletes an unused group for good', async () => {
            const id = await newGroup();
            expect((await removeGroup(ann, id).expect(200)).body).toEqual({ result: 'DELETED' });
            await t.api('get', `/group-ledgers/${id}`, ann).expect(403);
            await t.api('get', '/group-ledgers', bob).expect(200, []);
        });

        it('can not be archived while someone owes money or a payment waits', async () => {
            const id = await newGroup();
            await addBill(ann, id).expect(201);
            await removeGroup(ann, id).expect(409);
            const payment = idOf(await payAnn(id, 50));
            await removeGroup(ann, id).expect(409);
            await answer(payment).expect(200);
            expect((await removeGroup(ann, id).expect(200)).body).toEqual({ result: 'ARCHIVED' });
        });

        it('can be read by everyone but changed by nobody until the admin reopens it', async () => {
            const id = await newGroup();
            const split = { splits: [{ userId: ann.id, amount: 100 }] };
            const bill = idOf(await addBill(ann, id, split).expect(201));
            await removeGroup(ann, id).expect(200);

            for (const path of [`/group-ledgers/${id}`, `/shared-expenses?ledgerId=${id}`, `/settlements/balances?ledgerId=${id}`]) await t.api('get', path, bob).expect(200);
            await addBill(ann, id, split).expect(409);
            await t.api('patch', `/shared-expenses/${bill}`, ann, { description: 'Hotel' }).expect(409);
            await t.api('delete', `/shared-expenses/${bill}`, ann).expect(409);
            expect((await payAnn(id, 5)).status).toBe(409);
            await t.api('post', `/group-ledgers/${id}/members`, ann, { email: stranger.email }).expect(409);
            await t.api('patch', `/group-ledgers/${id}`, ann, { name: 'Goa' }).expect(409);
            await removeGroup(ann, id).expect(409);
            expect(await load(id)).toMatchObject({ name: 'Trip', status: 'ARCHIVED', members: [{}, {}] });

            await t.api('post', `/group-ledgers/${id}/reopen`, ann).expect(200);
            await addBill(bob, id).expect(201);
        });

        it('never hides a debt when bills arrive while it is being archived', async () => {
            const id = await newGroup();
            await addBill(ann, id, { splits: [{ userId: ann.id, amount: 100 }] }).expect(201);
            const [removed, ...bills] = await Promise.all([removeGroup(ann, id), ...Array.from({ length: 6 }, () => addBill(bob, id))]);
            const saved = bills.filter((r) => r.status === 201).length;
            expect(bills.every((r) => [201, 409].includes(r.status))).toBe(true);
            expect(removed.status).toBe(saved > 0 ? 409 : 200);
            expect((await load(id)).status).toBe(saved > 0 ? 'ACTIVE' : 'ARCHIVED');
        });
    });
});
