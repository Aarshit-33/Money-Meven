import { LedgerType, Prisma, SettlementStatus, TransactionType, WalletType } from '@prisma/client';
import { fromCents, splitEqually, toCents } from '../common/money';
import { balanceEffect } from '../wallets/wallet-balance';
import { DEMO_USERS, demoId } from './demo-accounts';

type Person = 'rahul' | 'priya' | 'aman' | 'sneha';
type Account = 'bank' | 'upi' | 'cash' | 'card';

const DAY = 24 * 60 * 60 * 1000;
const MONTHS = [5, 4, 3, 2, 1, 0]; // months ago

/**
 * The sample story: four friends, a shared flat, a trip and an old party.
 * Every wallet balance is added up from its own transactions, exactly like in the app,
 * and dates count back from today, so the demo never looks old.
 */
export function buildDemoData(now: Date) {
    const wallets: Prisma.WalletCreateManyInput[] = [];
    const transactions: Prisma.WalletTransactionCreateManyInput[] = [];
    const groups: Prisma.GroupLedgerCreateManyInput[] = [];
    const members: Prisma.LedgerMemberCreateManyInput[] = [];
    const expenses: Prisma.SharedExpenseCreateManyInput[] = [];
    const splits: Prisma.ExpenseSplitCreateManyInput[] = [];
    const settlements: Prisma.SettlementCreateManyInput[] = [];
    const groupPeople = new Map<string, Person[]>();
    const balances = new Map<string, Prisma.Decimal>();

    const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);
    /** Noon in India on a day of an earlier month, or of this one. */
    const onDay = (monthsAgo: number, day: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, day, 6, 30));
    const walletId = (person: Person, account: Account) => demoId(`${person}/${account}`);
    const memberId = (group: string, person: Person) => demoId(`${group}/${person}`);
    const nameOf = (person: Person) => DEMO_USERS.find((user) => user.id === demoId(person))!.name;

    function wallet(person: Person, account: Account, name: string, type: WalletType) {
        wallets.push({ id: walletId(person, account), userId: demoId(person), name, type, createdAt: new Date(daysAgo(300).getTime() + wallets.length * 1000) });
    }

    function entry(person: Person, account: Account, type: TransactionType, rupees: number, date: Date, details: Partial<Prisma.WalletTransactionCreateManyInput>) {
        if (date > now) return;
        const id = walletId(person, account);
        const amount = new Prisma.Decimal(rupees);
        balances.set(id, (balances.get(id) ?? new Prisma.Decimal(0)).add(balanceEffect(type, amount)));
        transactions.push({ id: demoId(`entry ${transactions.length}`), walletId: id, type, amount, date, createdAt: date, ...details });
    }
    const spend = (person: Person, account: Account, rupees: number, category: string, description: string, date: Date) =>
        entry(person, account, 'EXPENSE', rupees, date, { category, description });
    const earn = (person: Person, account: Account, rupees: number, category: string, description: string, date: Date) =>
        entry(person, account, 'INCOME', rupees, date, { category, description });

    function move(person: Person, from: Account, to: Account, rupees: number, date: Date) {
        const transferId = demoId(`transfer ${transactions.length}`);
        const title = (account: Account) => wallets.find((w) => w.id === walletId(person, account))!.name;
        entry(person, from, 'TRANSFER_OUT', rupees, date, { transferId, description: `Moved to ${title(to)}` });
        entry(person, to, 'TRANSFER_IN', rupees, date, { transferId, description: `Moved from ${title(from)}` });
    }

    /** The first person is the admin. */
    function group(key: string, name: string, type: LedgerType, people: Person[], createdAt: Date, archived = false) {
        groupPeople.set(key, people);
        groups.push({ id: demoId(key), name, type, status: archived ? 'ARCHIVED' : 'ACTIVE', createdAt });
        people.forEach((person, i) => members.push({
            id: memberId(key, person), ledgerId: demoId(key), userId: demoId(person),
            role: i === 0 ? 'ADMIN' : 'MEMBER', joinedAt: new Date(createdAt.getTime() + i * 1000),
        }));
    }

    /** A group bill paid from the payer's wallet. Without shares, it is split equally. */
    function bill(key: string, payer: Person, account: Account, rupees: number, category: string, description: string, date: Date, shares?: Partial<Record<Person, number>>) {
        if (date > now) return;
        const id = demoId(`bill ${expenses.length}`);
        const people = groupPeople.get(key)!;
        const equal = splitEqually(toCents(rupees), people.length);
        const owed = shares
            ? Object.entries(shares).map(([person, share]) => [person as Person, toCents(share)] as const)
            : people.map((person, i) => [person, equal[i]] as const);

        expenses.push({ id, ledgerId: demoId(key), payerId: memberId(key, payer), amount: rupees, category, description, date, createdAt: date, createdById: demoId(payer) });
        splits.push(...owed.map(([person, cents]) => ({ id: demoId(`share ${id} ${person}`), expenseId: id, memberId: memberId(key, person), amountOwed: fromCents(cents) })));
        entry(payer, account, 'EXPENSE', rupees, date, { category, description, sharedExpenseId: id });
    }

    /** One person paying another back. The money moves only when it is approved. */
    function pay(key: string, from: Person, fromAccount: Account, to: Person, toAccount: Account, rupees: number, date: Date, status: SettlementStatus = 'APPROVED') {
        if (date > now) return;
        const settlementId = demoId(`payment ${settlements.length}`);
        settlements.push({
            id: settlementId, ledgerId: demoId(key), payerId: memberId(key, from), payeeId: memberId(key, to),
            amount: rupees, status, payerWalletId: walletId(from, fromAccount), createdAt: date,
        });
        if (status !== 'APPROVED') return;
        entry(from, fromAccount, 'TRANSFER_OUT', rupees, date, { settlementId, description: `Paid ${nameOf(to)}` });
        entry(to, toAccount, 'TRANSFER_IN', rupees, date, { settlementId, description: `Received from ${nameOf(from)}` });
    }

    // --- Wallets, with the money each person starts with ---
    wallet('rahul', 'bank', 'Salary account', 'BANK');
    wallet('rahul', 'upi', 'Everyday UPI', 'UPI');
    wallet('rahul', 'cash', 'Pocket money', 'CASH');
    wallet('priya', 'bank', 'Bank account', 'BANK');
    wallet('priya', 'upi', 'Everyday UPI', 'UPI');
    wallet('aman', 'bank', 'Bank account', 'BANK');
    wallet('aman', 'upi', 'Everyday UPI', 'UPI');
    wallet('sneha', 'bank', 'Business account', 'BANK');
    wallet('sneha', 'upi', 'Everyday UPI', 'UPI');

    const start = onDay(8, 1);
    earn('rahul', 'bank', 64_000, 'Other', 'Opening balance', start);
    earn('rahul', 'upi', 6_500, 'Other', 'Opening balance', start);
    earn('rahul', 'cash', 3_000, 'Other', 'Opening balance', start);
    earn('priya', 'bank', 88_000, 'Other', 'Opening balance', start);
    earn('priya', 'upi', 9_000, 'Other', 'Opening balance', start);
    earn('aman', 'bank', 31_000, 'Other', 'Opening balance', start);
    earn('aman', 'upi', 5_000, 'Other', 'Opening balance', start);
    earn('sneha', 'bank', 72_000, 'Other', 'Opening balance', start);
    earn('sneha', 'upi', 8_000, 'Other', 'Opening balance', start);

    group('flat', 'Flat 402', 'FLAT', ['rahul', 'priya', 'aman'], onDay(6, 28));
    group('goa', 'Goa trip', 'TRIP', ['sneha', 'rahul', 'priya', 'aman'], daysAgo(40));
    group('party', "Sneha's birthday", 'EVENT', ['priya', 'rahul', 'sneha'], daysAgo(96), true);

    // --- Every month: salaries, the flat's bills and everyday spending ---
    for (const ago of MONTHS) {
        const vary = (base: number, step: number) => base + ((ago * 7) % 5) * step;

        earn('rahul', 'bank', 58_000, 'Salary', 'Monthly salary', onDay(ago, 1));
        earn('priya', 'bank', 64_000, 'Salary', 'Monthly salary', onDay(ago, 1));
        earn('aman', 'bank', 44_000, 'Salary', 'Monthly salary', onDay(ago, 1));
        earn('sneha', 'bank', vary(41_000, 5_500), 'Freelance', 'Design project', onDay(ago, 4));

        bill('flat', 'priya', 'bank', 36_000, 'Rent', 'Flat rent', onDay(ago, 2));
        pay('flat', 'rahul', 'bank', 'priya', 'bank', 12_000, onDay(ago, 3));
        pay('flat', 'aman', 'bank', 'priya', 'bank', 12_000, onDay(ago, 4));
        bill('flat', 'rahul', 'bank', vary(1_860, 145), 'Bills', 'Electricity', onDay(ago, 9));
        bill('flat', 'aman', 'upi', 999, 'Bills', 'Internet', onDay(ago, 11));

        move('rahul', 'bank', 'upi', 12_000, onDay(ago, 5));
        move('rahul', 'bank', 'cash', 2_000, onDay(ago, 5));
        spend('rahul', 'upi', vary(3_120, 240), 'Groceries', 'Weekly groceries', onDay(ago, 7));
        spend('rahul', 'upi', vary(1_450, 180), 'Food', 'Lunch with the team', onDay(ago, 12));
        spend('rahul', 'cash', vary(620, 90), 'Travel', 'Auto rides', onDay(ago, 14));
        spend('rahul', 'upi', 649, 'Entertainment', 'Film streaming', onDay(ago, 16));
        spend('rahul', 'bank', vary(2_400, 700), 'Shopping', 'Clothes', onDay(ago, 21));
        spend('rahul', 'upi', 1_200, 'Health', 'Gym', onDay(ago, 6));

        move('priya', 'bank', 'upi', 9_000, onDay(ago, 5));
        spend('priya', 'upi', vary(2_800, 260), 'Groceries', 'Supermarket', onDay(ago, 8));
        spend('priya', 'bank', 4_500, 'Education', 'Data science course', onDay(ago, 10));
        spend('priya', 'upi', vary(1_900, 220), 'Food', 'Dinner out', onDay(ago, 17));
        spend('priya', 'upi', 1_150, 'Travel', 'Metro card', onDay(ago, 6));

        move('aman', 'bank', 'upi', 9_000, onDay(ago, 5));
        spend('aman', 'upi', vary(2_300, 210), 'Food', 'Eating out', onDay(ago, 13));
        spend('aman', 'upi', vary(1_700, 150), 'Travel', 'Petrol', onDay(ago, 9));
        spend('aman', 'bank', 6_200, 'Other', 'Bike loan', onDay(ago, 7));

        move('sneha', 'bank', 'upi', 10_000, onDay(ago, 6));
        spend('sneha', 'bank', 17_500, 'Rent', 'Studio rent', onDay(ago, 5));
        spend('sneha', 'upi', vary(2_600, 190), 'Groceries', 'Groceries', onDay(ago, 9));
        spend('sneha', 'bank', 1_799, 'Bills', 'Design software', onDay(ago, 12));
    }

    // --- An old party, fully settled, so the group is archived ---
    bill('party', 'priya', 'upi', 5_400, 'Food', 'Dinner', daysAgo(94));
    bill('party', 'rahul', 'upi', 1_500, 'Food', 'Cake', daysAgo(94.1));
    pay('party', 'sneha', 'upi', 'priya', 'upi', 2_300, daysAgo(92));
    pay('party', 'rahul', 'upi', 'priya', 'upi', 800, daysAgo(91));

    // --- The trip ---
    bill('goa', 'rahul', 'bank', 21_600, 'Travel', 'Flight tickets', daysAgo(38));
    bill('goa', 'sneha', 'bank', 24_000, 'Travel', 'Beach house, 3 nights', daysAgo(30));
    bill('goa', 'aman', 'upi', 3_200, 'Travel', 'Scooter rental', daysAgo(29));
    bill('goa', 'priya', 'upi', 5_850, 'Food', 'Seafood dinner', daysAgo(28.4), { sneha: 1_250, rahul: 1_900, priya: 1_200, aman: 1_500 });
    bill('goa', 'rahul', 'bank', 6_000, 'Entertainment', 'Scuba diving', daysAgo(28), { rahul: 3_000, aman: 3_000 });
    pay('goa', 'priya', 'bank', 'rahul', 'bank', 4_000, daysAgo(20));

    // --- The last few days, so the home screen always has something new ---
    bill('flat', 'aman', 'upi', 1_740, 'Other', 'New water filter', daysAgo(6.2));
    earn('rahul', 'bank', 4_500, 'Freelance', 'Logo for a friend', daysAgo(5.1));
    pay('goa', 'priya', 'bank', 'sneha', 'bank', 2_500, daysAgo(4.3));
    spend('sneha', 'upi', 480, 'Food', 'Coffee with a client', daysAgo(3.4));
    spend('rahul', 'upi', 340, 'Food', 'Breakfast', daysAgo(2.6));
    pay('goa', 'aman', 'bank', 'rahul', 'bank', 4_000, daysAgo(2.1));
    bill('flat', 'rahul', 'upi', 2_340, 'Groceries', 'Groceries for the flat', daysAgo(1.2));
    pay('flat', 'priya', 'upi', 'rahul', 'upi', 1_500, daysAgo(0.6));

    // Three payments still wait for an answer, so a visitor can approve or reject one as Rahul or Sneha.
    pay('goa', 'aman', 'bank', 'rahul', 'bank', 2_500, daysAgo(0.2), 'PENDING');
    pay('goa', 'aman', 'bank', 'sneha', 'bank', 3_000, daysAgo(0.15), 'PENDING');
    pay('goa', 'priya', 'upi', 'sneha', 'bank', 1_050, daysAgo(0.1), 'PENDING');

    for (const w of wallets) w.balance = balances.get(w.id!);
    return { wallets, transactions, groups, members, expenses, splits, settlements };
}
