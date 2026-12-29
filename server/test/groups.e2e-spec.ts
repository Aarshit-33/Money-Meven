import { startApp, TestUser } from './helpers';

interface Group {
    id: string;
    members: { id: string; userId: string }[];
    expenses: { id: string }[];
}

interface Balances {
    balances: { memberId: string; amount: number }[];
    suggestedPayments: { fromId: string; toId: string; amount: number }[];
}

describe('Groups, shared expenses and settlements', () => {
    let t: Awaited<ReturnType<typeof startApp>>;
    let ann: TestUser, bob: TestUser, cat: TestUser, stranger: TestUser;
    let group: Group;

    beforeAll(async () => {
        t = await startApp();
        [ann, bob, cat, stranger] = await Promise.all(['ann', 'bob', 'cat', 'stranger'].map((n) => t.signUp(n)));
    });
    afterAll(() => t.app.close());

    beforeEach(async () => {
        const { id } = (await t.api('post', '/group-ledgers', ann, { name: 'Trip', type: 'TRIP' }).expect(201)).body as Group;
        for (const { email } of [bob, cat]) await t.api('post', `/group-ledgers/${id}/members`, ann, { email }).expect(201);
        group = await loadGroup(id);
    });

    const loadGroup = async (id: string) => (await t.api('get', `/group-ledgers/${id}`, ann).expect(200)).body as Group;
    const member = (user: TestUser) => group.members.find((m) => m.userId === user.id)!.id;
    const addExpense = (user: TestUser, body: object) =>
        t.api('post', '/shared-expenses', user, { ledgerId: group.id, description: 'Dinner', amount: 100, ...body });
    const balances = async () => (await t.api('get', `/settlements/balances?ledgerId=${group.id}`, ann).expect(200)).body as Balances;
    const balanceOf = async (user: TestUser) => (await balances()).balances.find((b) => b.memberId === member(user))!.amount;

    it('splits 100 between three people without losing a paisa', async () => {
        const { splits } = (await addExpense(ann, {}).expect(201)).body as { splits: { amountOwed: string }[] };
        expect(splits.map((s) => s.amountOwed).sort()).toEqual(['33.33', '33.33', '33.34']);

        const result = await balances();
        expect(result.balances.reduce((sum, b) => sum + Math.round(b.amount * 100), 0)).toBe(0);
        expect(result.suggestedPayments).toHaveLength(2);
    });

    it('accepts custom shares only if they add up', async () => {
        const shares = (a: number, b: number) => [{ userId: ann.id, amount: a }, { userId: bob.id, amount: b }];
        await addExpense(ann, { splits: shares(0, 100) }).expect(201);
        expect(await balanceOf(bob)).toBe(-100);

        await addExpense(ann, { splits: shares(50, 49.99) }).expect(400);
        await addExpense(ann, { splits: shares(-50, 150) }).expect(400);
        await addExpense(ann, { splits: [] }).expect(400);
        await addExpense(ann, { splits: [{ userId: bob.id, amount: 50 }, { userId: bob.id, amount: 50 }] }).expect(400);
        await addExpense(ann, { splits: [{ userId: stranger.id, amount: 100 }] }).expect(400);
        await addExpense(ann, { amount: -60 }).expect(400);
    });

    it('stops people outside the group from adding expenses, even in the name of a member', async () => {
        await addExpense(stranger, {}).expect(403);
        await addExpense(stranger, { payerId: ann.id }).expect(403);
        await addExpense(ann, { payerId: stranger.id }).expect(400);
        expect((await loadGroup(group.id)).expenses).toEqual([]);
    });

    it('lets only the author edit or delete an expense', async () => {
        const { id } = (await addExpense(ann, {}).expect(201)).body as { id: string };
        await t.api('patch', `/shared-expenses/${id}`, bob, { amount: 3 }).expect(403);
        await t.api('delete', `/shared-expenses/${id}`, bob).expect(403);
        await t.api('patch', `/shared-expenses/${id}`, ann, { amount: 50, payerId: bob.id }).expect(200);
        expect(await balanceOf(bob)).toBeCloseTo(33.33, 2);
    });

    it('removes a deleted expense from the group, the list and the balances', async () => {
        const { id } = (await addExpense(ann, {}).expect(201)).body as { id: string };
        await t.api('delete', `/shared-expenses/${id}`, ann).expect(200);

        await t.api('delete', `/shared-expenses/${id}`, ann).expect(404);
        await t.api('patch', `/shared-expenses/${id}`, ann, { amount: 5 }).expect(404);
        expect((await loadGroup(group.id)).expenses).toEqual([]);
        await t.api('get', `/shared-expenses?ledgerId=${group.id}`, ann).expect(200, []);
        expect((await balances()).suggestedPayments).toEqual([]);
    });

    describe('paying a bill from a wallet', () => {
        interface Payment { id: string; walletId: string; amount: string; sharedExpenseId: string }

        const newWallet = async (user: TestUser) => {
            const { id } = (await t.api('post', '/wallets', user, { name: 'Cash', type: 'CASH' }).expect(201)).body as { id: string };
            await t.api('post', '/transactions', user, { walletId: id, type: 'INCOME', amount: 500 }).expect(201);
            return id;
        };
        const walletBalance = async (user: TestUser, id: string) =>
            Number(((await t.api('get', `/wallets/${id}`, user).expect(200)).body as { balance: string }).balance);
        const payments = async (user: TestUser, id: string) =>
            ((await t.api('get', `/transactions?walletId=${id}`, user).expect(200)).body as Payment[]).filter((p) => p.sharedExpenseId);
        const addPaid = async (walletId: string) =>
            ((await addExpense(ann, { walletId }).expect(201)).body as { id: string }).id;

        it('lowers the balance, and follows every edit and the delete', async () => {
            const [cash, bank] = [await newWallet(ann), await newWallet(ann)];
            const id = await addPaid(cash);
            expect(await walletBalance(ann, cash)).toBe(400);
            expect(await payments(ann, cash)).toMatchObject([{ amount: '100', sharedExpenseId: id }]);

            await t.api('patch', `/shared-expenses/${id}`, ann, { amount: 60 }).expect(200);
            expect(await walletBalance(ann, cash)).toBe(440);

            await t.api('patch', `/shared-expenses/${id}`, ann, { walletId: bank }).expect(200);
            expect([await walletBalance(ann, cash), await walletBalance(ann, bank)]).toEqual([500, 440]);

            await t.api('delete', `/shared-expenses/${id}`, ann).expect(200);
            expect(await walletBalance(ann, bank)).toBe(500);
            expect(await payments(ann, bank)).toEqual([]);
        });

        it('gives the money back when the wallet is removed or someone else becomes the payer', async () => {
            const cash = await newWallet(ann);
            const first = await addPaid(cash);
            await t.api('patch', `/shared-expenses/${first}`, ann, { walletId: null }).expect(200);
            const second = await addPaid(cash);
            await t.api('patch', `/shared-expenses/${second}`, ann, { payerId: bob.id }).expect(200);
            expect(await walletBalance(ann, cash)).toBe(500);
        });

        it('never takes money from the wrong wallet, and saves nothing when it refuses', async () => {
            const [annCash, bobCash] = [await newWallet(ann), await newWallet(bob)];
            await addExpense(ann, { walletId: bobCash }).expect(403);
            await addExpense(ann, { walletId: 'unknown' }).expect(404);
            await addExpense(ann, { walletId: annCash, payerId: bob.id }).expect(400);
            expect((await loadGroup(group.id)).expenses).toEqual([]);
            expect([await walletBalance(ann, annCash), await walletBalance(bob, bobCash)]).toEqual([500, 500]);
        });

        it('only changes the payment through the group expense', async () => {
            const cash = await newWallet(ann);
            await addPaid(cash);
            const [payment] = await payments(ann, cash);
            await t.api('patch', `/transactions/${payment.id}`, ann, { amount: 1 }).expect(409);
            await t.api('delete', `/transactions/${payment.id}`, ann).expect(409);
            expect(await walletBalance(ann, cash)).toBe(400);
        });

        it('stays correct when edits and deletes arrive together', async () => {
            const [cash, bank] = [await newWallet(ann), await newWallet(ann)];
            const [one, two] = [await addPaid(cash), await addPaid(bank)];
            const edits = [10, 20, 30].flatMap((amount) => [
                t.api('patch', `/shared-expenses/${one}`, ann, { amount, walletId: amount === 20 ? cash : bank }),
                t.api('patch', `/shared-expenses/${two}`, ann, { amount, walletId: amount === 20 ? bank : cash }),
            ]);
            expect((await Promise.all(edits)).every((r) => r.status === 200)).toBe(true);
            for (const id of [cash, bank]) {
                const spent = (await payments(ann, id)).reduce((sum, p) => sum + Number(p.amount), 0);
                expect(await walletBalance(ann, id)).toBe(500 - spent);
            }

            const deletes = await Promise.all([1, 2, 3].map(() => t.api('delete', `/shared-expenses/${one}`, ann)));
            expect(deletes.map((r) => r.status).sort()).toEqual([200, 404, 404]);
            await t.api('delete', `/shared-expenses/${two}`, ann).expect(200);
            expect([await walletBalance(ann, cash), await walletBalance(ann, bank)]).toEqual([500, 500]);
        });

        it('does not show the group which wallet was used', async () => {
            const cash = await newWallet(ann);
            await addPaid(cash);
            const seenByBob = (await t.api('get', `/group-ledgers/${group.id}`, bob).expect(200)).text;
            expect(seenByBob).not.toContain(cash);
        });
    });

    describe('settlements', () => {
        const pay = (amount: unknown) => t.api('post', '/settlements', bob, { ledgerId: group.id, payeeId: member(ann), amount });
        const answer = (id: string, user: TestUser, status: string) => t.api('patch', `/settlements/${id}`, user, { status });

        it('counts once the person being paid approves, and then stays final', async () => {
            await addExpense(ann, {}).expect(201);
            const owed = await balanceOf(bob);
            const { id } = (await pay(20).expect(201)).body as { id: string };
            expect(await balanceOf(bob)).toBe(owed);

            await answer(id, bob, 'APPROVED').expect(403);
            await answer(id, ann, 'APPROVED').expect(200);
            for (const status of ['REJECTED', 'APPROVED']) await answer(id, ann, status).expect(409);
            await answer(id, ann, 'PENDING').expect(400);

            expect(await balanceOf(bob)).toBeCloseTo(owed + 20, 2);
        });

        it('lists group bills and settlements a page at a time', async () => {
            for (const amount of [1, 2, 3]) {
                await addExpense(bob, { amount }).expect(201);
                await t.api('post', '/settlements', bob, { ledgerId: group.id, payeeId: member(ann), amount }).expect(201);
            }
            for (const list of ['shared-expenses', 'settlements']) {
                const pages = await Promise.all([0, 2].map((offset) => t.api('get', `/${list}?ledgerId=${group.id}&limit=2&offset=${offset}`, cat).expect(200)));
                const total = Number(pages[0].headers['x-total-count']);
                const ids = pages.flatMap((p) => (p.body as { id: string }[]).map(({ id }) => id));
                expect(total).toBeGreaterThanOrEqual(3);
                expect(ids).toHaveLength(Math.min(4, total));
                expect(new Set(ids).size).toBe(ids.length);
                await t.api('get', `/${list}?ledgerId=${group.id}&limit=101`, cat).expect(400);
                await t.api('get', `/${list}?ledgerId=${group.id}`, stranger).expect(403);
            }
            const pending = await t.api('get', `/settlements?ledgerId=${group.id}&status=PENDING`, ann).expect(200);
            expect((pending.body as { status: string }[]).every((s) => s.status === 'PENDING')).toBe(true);
            await t.api('get', '/shared-expenses', ann).expect(400);
        });

        it('keeps the day of a bill and its wallet payment the same', async () => {
            const walletId = ((await t.api('post', '/wallets', ann, { name: 'Bank', type: 'BANK' }).expect(201)).body as { id: string }).id;
            const paidOn = async () => ((await t.api('get', `/transactions?walletId=${walletId}`, ann).expect(200)).body as { date: string }[]).map((x) => x.date);
            const { id } = (await addExpense(ann, { walletId, date: '2026-03-10T10:00:00.000Z' }).expect(201)).body as { id: string };
            expect(await paidOn()).toEqual(['2026-03-10T10:00:00.000Z']);
            const moved = await t.api('patch', `/shared-expenses/${id}`, ann, { date: '2026-03-08T10:00:00.000Z' }).expect(200);
            expect(moved.body).toMatchObject({ date: '2026-03-08T10:00:00.000Z', amount: '100' });
            expect(await paidOn()).toEqual(['2026-03-08T10:00:00.000Z']);
            await t.api('patch', `/shared-expenses/${id}`, ann, { date: 'soon' }).expect(400);
        });

        it('refuses a wallet in another currency', async () => {
            const { id } = (await t.api('post', '/wallets', bob, { name: 'Dollars', type: 'CASH', currency: 'USD' }).expect(201)).body as { id: string };
            await t.api('post', '/settlements', bob, { ledgerId: group.id, payeeId: member(ann), amount: 20, walletId: id }).expect(400);
            await addExpense(bob, { walletId: id }).expect(400);
        });

        it('lets the author change the category of a bill', async () => {
            const { id } = (await addExpense(ann, { category: 'Food' }).expect(201)).body as { id: string };
            const changed = await t.api('patch', `/shared-expenses/${id}`, ann, { category: 'Travel' }).expect(200);
            expect(changed.body).toMatchObject({ category: 'Travel', description: 'Dinner' });
        });

        describe('with wallets', () => {
            const newWallet = async (user: TestUser) => {
                const { id } = (await t.api('post', '/wallets', user, { name: 'Bank', type: 'BANK' }).expect(201)).body as { id: string };
                await t.api('post', '/transactions', user, { walletId: id, type: 'INCOME', amount: 100 }).expect(201);
                return id;
            };
            const walletBalance = async (user: TestUser, id: string) =>
                Number(((await t.api('get', `/wallets/${id}`, user).expect(200)).body as { balance: string }).balance);
            const payFrom = async (walletId?: string) =>
                ((await t.api('post', '/settlements', bob, { ledgerId: group.id, payeeId: member(ann), amount: 20, walletId }).expect(201)).body as { id: string }).id;
            const approve = (id: string, walletId?: string) => t.api('patch', `/settlements/${id}`, ann, { status: 'APPROVED', walletId });

            it('moves the money only on approval, and only once', async () => {
                const [from, to] = [await newWallet(bob), await newWallet(ann)];
                const id = await payFrom(from);
                expect(await walletBalance(bob, from)).toBe(100);

                const answers = await Promise.all([1, 2, 3].map(() => approve(id, to)));

                expect(answers.map((r) => r.status).sort()).toEqual([200, 409, 409]);
                expect([await walletBalance(bob, from), await walletBalance(ann, to)]).toEqual([80, 120]);
            });

            it('moves nothing when the payment is rejected', async () => {
                const from = await newWallet(bob);
                const id = await payFrom(from);
                await t.api('patch', `/settlements/${id}`, ann, { status: 'REJECTED', walletId: await newWallet(ann) }).expect(400);
                await answer(id, ann, 'REJECTED').expect(200);
                expect(await walletBalance(bob, from)).toBe(100);
            });

            it('works when only one person uses a wallet', async () => {
                const [from, to] = [await newWallet(bob), await newWallet(ann)];
                await approve(await payFrom(from)).expect(200);
                await approve(await payFrom(), to).expect(200);
                expect([await walletBalance(bob, from), await walletBalance(ann, to)]).toEqual([80, 120]);
            });

            it("never touches someone else's wallet, and a refused approval changes nothing", async () => {
                const [bobs, anns] = [await newWallet(bob), await newWallet(ann)];
                await t.api('post', '/settlements', bob, { ledgerId: group.id, payeeId: member(ann), amount: 20, walletId: anns }).expect(403);
                const id = await payFrom(bobs);
                await approve(id, bobs).expect(403);
                expect([await walletBalance(bob, bobs), await walletBalance(ann, anns)]).toEqual([100, 100]);
                await approve(id, anns).expect(200);
            });

            it('keeps the wallet private, the records final, and reports free of transfers', async () => {
                const [from, to] = [await newWallet(bob), await newWallet(ann)];
                const reports = () => Promise.all([bob, ann].map(async (u) =>
                    ((await t.api('get', '/reports/summary?months=1', u).expect(200)).body as { months: object[] }).months));
                const reportsBefore = await reports();
                const id = await payFrom(from);
                const seen = [
                    await t.api('get', '/settlements', ann).expect(200),
                    await t.api('get', `/settlements?ledgerId=${group.id}`, cat).expect(200),
                    await approve(id, to).expect(200),
                ];
                for (const res of seen) expect(res.text).not.toContain(from);

                const [record] = (await t.api('get', `/transactions?walletId=${from}&type=TRANSFER_OUT`, bob).expect(200)).body as { id: string }[];
                await t.api('patch', `/transactions/${record.id}`, bob, { amount: 1 }).expect(409);
                await t.api('delete', `/transactions/${record.id}`, bob).expect(409);

                expect([await walletBalance(bob, from), await walletBalance(ann, to)]).toEqual([80, 120]);
                expect(await reports()).toEqual(reportsBefore);
            });
        });

        it('accepts one answer when approve and reject arrive together', async () => {
            const { id } = (await pay(20).expect(201)).body as { id: string };
            const results = await Promise.all([answer(id, ann, 'APPROVED'), answer(id, ann, 'REJECTED')]);
            expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
        });

        it('rejects amounts that are not above zero', async () => {
            for (const amount of [-500, 0, 'abc']) await pay(amount).expect(400);
        });
    });
});
