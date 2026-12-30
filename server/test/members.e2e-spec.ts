import { startApp, TestUser } from './helpers';

interface Member { id: string; userId: string; role: string }

describe('Leaving a group and removing members', () => {
    let t: Awaited<ReturnType<typeof startApp>>;
    let ann: TestUser, bob: TestUser, cem: TestUser, stranger: TestUser, group: string;
    beforeAll(async () => { t = await startApp(); });
    afterAll(() => t.app.close());

    const idOf = (res: { body: unknown }) => (res.body as { id: string }).id;
    const add = (by: TestUser, user: TestUser) => t.api('post', `/group-ledgers/${group}/members`, by, { email: user.email });
    const members = async (by = ann) => ((await t.api('get', `/group-ledgers/${group}`, by).expect(200)).body as { members: Member[] }).members;
    const place: Record<string, string> = {};
    const remove = (by: TestUser, user: TestUser) => t.api('delete', `/group-ledgers/${group}/members/${place[user.id]}`, by);
    const makeAdmin = (by: TestUser, user: TestUser) => t.api('post', `/group-ledgers/${group}/members/${place[user.id]}/make-admin`, by);
    const addBill = (by: TestUser, body: object = {}) => t.api('post', '/shared-expenses', by, { ledgerId: group, description: 'Dinner', amount: 90, ...body });
    const only = (...users: TestUser[]) => users.map((u) => ({ userId: u.id, amount: 90 / users.length }));
    const pay = async (from: TestUser, to: TestUser, amount: number) => idOf(await t.api('post', '/settlements', from, { ledgerId: group, payeeId: place[to.id], amount }).expect(201));
    const approve = (by: TestUser, id: string) => t.api('patch', `/settlements/${id}`, by, { status: 'APPROVED' }).expect(200);
    const balances = async (by = ann) => {
        const body = (await t.api('get', `/settlements/balances?ledgerId=${group}`, by).expect(200)).body as { balances: { memberId: string; amount: number }[] };
        return new Map(body.balances.map((b) => [b.memberId, b.amount]));
    };
    const message = (res: { body: unknown }) => (res.body as { message: string }).message;

    /** Ann is the admin. Bob and Cem are members. */
    beforeEach(async () => {
        [ann, bob, cem, stranger] = await Promise.all(['ann', 'bob', 'cem', 'stranger'].map((n) => t.signUp(n)));
        group = idOf(await t.api('post', '/group-ledgers', ann, { name: 'Trip', type: 'TRIP' }).expect(201));
        await add(ann, bob).expect(201);
        await add(ann, cem).expect(201);
        for (const m of await members()) place[m.userId] = m.id;
    });

    it('shuts the group for someone who left', async () => {
        await remove(bob, bob).expect(204);
        expect((await members()).map((m) => m.userId)).not.toContain(bob.id);
        expect((await t.api('get', '/group-ledgers', bob).expect(200)).body).toEqual([]);
        await t.api('get', `/group-ledgers/${group}`, bob).expect(403);
        await t.api('get', `/shared-expenses?ledgerId=${group}`, bob).expect(403);
        await t.api('get', `/settlements?ledgerId=${group}`, bob).expect(403);
        await t.api('get', `/settlements/balances?ledgerId=${group}`, bob).expect(403);
        await addBill(bob).expect(403);
        await add(bob, stranger).expect(403);
        await t.api('post', '/settlements', bob, { ledgerId: group, payeeId: place[ann.id], amount: 1 }).expect(403);
        await remove(bob, bob).expect(403);
    });

    it('lets only the admin remove others', async () => {
        await remove(bob, cem).expect(403);
        await remove(stranger, cem).expect(403);
        await remove(ann, cem).expect(204);
        await remove(ann, cem).expect(404);
        expect(await members()).toHaveLength(2);
    });

    it('keeps people in until they are settled up, whether they owe or are owed', async () => {
        await addBill(ann, { splits: only(ann, bob) }).expect(201);
        expect(message(await remove(bob, bob).expect(409))).toContain('not settled up');
        expect(message(await remove(ann, bob).expect(409))).toBe('bob is not settled up yet. They must settle up first.');
        await addBill(cem, { splits: only(ann) }).expect(201);
        await remove(cem, cem).expect(409);

        const payment = await pay(bob, ann, 45);
        expect(message(await remove(bob, bob).expect(409))).toContain('waiting for approval');
        await approve(ann, payment);
        await remove(bob, bob).expect(204);
    });

    it('keeps old bills and balances right after someone left', async () => {
        const bill = idOf(await addBill(bob, { payerId: bob.id }).expect(201));
        await approve(bob, await pay(ann, bob, 30));
        await approve(bob, await pay(cem, bob, 30));
        await remove(bob, bob).expect(204);

        const old = ((await t.api('get', `/shared-expenses?ledgerId=${group}`, ann).expect(200)).body as { id: string; payer: { userId: string; user: { name: string } } }[])[0];
        expect(old).toMatchObject({ id: bill, payer: { userId: bob.id, user: { name: 'bob' } } });
        expect(await balances()).toEqual(new Map([[place[ann.id], 0], [place[cem.id], 0]]));

        // New bills are shared only between the people who are still there.
        await addBill(ann).expect(201);
        expect(await balances()).toEqual(new Map([[place[ann.id], 45], [place[cem.id], -45]]));
        await addBill(ann, { payerId: bob.id }).expect(400);
        await addBill(ann, { splits: only(ann, bob) }).expect(400);
        await t.api('post', '/settlements', ann, { ledgerId: group, payeeId: place[bob.id], amount: 1 }).expect(400);
    });

    it("never changes the money in a bill of someone who left, only its details", async () => {
        const bill = idOf(await addBill(ann, { splits: only(ann, bob) }).expect(201));
        await approve(ann, await pay(bob, ann, 45));
        await remove(ann, bob).expect(204);

        const change = (body: object) => t.api('patch', `/shared-expenses/${bill}`, ann, body);
        for (const body of [{ amount: 100 }, { amount: 90 }, { splits: only(ann) }, { payerId: cem.id }]) {
            expect(message(await change(body).expect(409))).toContain('bob left the group');
        }
        await t.api('delete', `/shared-expenses/${bill}`, ann).expect(409);
        await change({ description: 'Lunch', category: 'Food', payerId: ann.id }).expect(200);

        await add(ann, bob).expect(201);
        expect((await balances()).get(place[bob.id])).toBe(0);
        await t.api('delete', `/shared-expenses/${bill}`, ann).expect(200);
        expect((await balances()).get(place[bob.id])).toBe(45);
    });

    it('gives someone who comes back their old place, as a normal member', async () => {
        await remove(bob, bob).expect(204);
        await add(cem, bob).expect(201);
        await add(cem, bob).expect(409);
        expect((await members(bob)).find((m) => m.userId === bob.id)).toMatchObject({ id: place[bob.id], role: 'MEMBER' });
    });

    it('always keeps exactly one admin', async () => {
        expect(message(await remove(ann, ann).expect(409))).toContain('Make someone else the admin');
        await makeAdmin(bob, bob).expect(403);
        await makeAdmin(stranger, bob).expect(403);

        // Two hand-overs at the same moment: the second one comes from someone who is no longer the admin.
        const statuses = (await Promise.all([makeAdmin(ann, bob), makeAdmin(ann, cem)])).map((r) => r.status);
        expect(statuses.sort()).toEqual([204, 403]);
        expect((await members()).filter((m) => m.role === 'ADMIN')).toHaveLength(1);
        await remove(ann, ann).expect(204);
        await t.api('patch', `/group-ledgers/${group}`, ann, { name: 'Mine' }).expect(403);
    });

    it('keeps the role when the admin picks themselves', async () => {
        await makeAdmin(ann, ann).expect(204);
        expect((await members()).find((m) => m.userId === ann.id)!.role).toBe('ADMIN');
    });

    it('sends the last person to delete the group', async () => {
        await remove(ann, bob).expect(204);
        await remove(ann, cem).expect(204);
        expect(message(await remove(ann, ann).expect(409))).toContain('Delete the group');
        expect((await t.api('delete', `/group-ledgers/${group}`, ann).expect(200)).body).toEqual({ result: 'DELETED' });
    });

    it('changes nothing in an archived group, and never touches another group', async () => {
        await addBill(ann, { splits: only(ann) }).expect(201);
        const first = { group, bob: place[bob.id] };
        await t.api('delete', `/group-ledgers/${group}`, ann).expect(200);
        await remove(bob, bob).expect(409);
        await makeAdmin(ann, bob).expect(409);

        group = idOf(await t.api('post', '/group-ledgers', cem, { name: 'Other', type: 'TRIP' }).expect(201));
        await t.api('delete', `/group-ledgers/${group}/members/${first.bob}`, cem).expect(404);
        await t.api('post', `/group-ledgers/${group}/members/${first.bob}/make-admin`, cem).expect(404);
    });

    it('never leaves someone outside with a debt when a bill arrives at the same moment', async () => {
        for (let i = 0; i < 8; i++) {
            const [bill, leaving] = await Promise.all([addBill(ann, { amount: 30 }), remove(bob, bob)]);
            expect(bill.status).toBe(201);
            const shares = (bill.body as { splits: { memberId: string }[] }).splits.map((s) => s.memberId);
            // Either Bob left first and has no share, or the bill came first and Bob is still in.
            expect(shares.includes(place[bob.id])).toBe(leaving.status === 409);
            expect([...(await balances()).values()].reduce((sum, x) => sum + Math.round(x * 100), 0)).toBe(0);
            if (leaving.status === 409) await t.api('delete', `/shared-expenses/${idOf(bill)}`, ann).expect(200);
            else await add(ann, bob).expect(201);
        }
    });
});
