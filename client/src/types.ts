/** Shapes the API returns. Money arrives as text, so no digits are lost on the way. */

export interface Person {
    id: string;
    name: string | null;
    username: string;
}

export interface User extends Person {
    email: string;
}

export type WalletType = 'CASH' | 'BANK' | 'UPI' | 'CREDIT_CARD';

export interface Wallet {
    id: string;
    name: string;
    type: WalletType;
    currency: string;
    balance: string;
    /** Set when it was deleted but has past entries. */
    archivedAt: string | null;
}

/** What deleting did. Anything with history is archived instead. */
export interface Removal {
    result: 'DELETED' | 'ARCHIVED';
}

export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER_IN' | 'TRANSFER_OUT';

export interface Transaction {
    id: string;
    walletId: string;
    type: TransactionType;
    amount: string;
    category: string | null;
    description: string | null;
    date: string;
    /** Set when it belongs to a group bill or settlement, so it can only be changed there. */
    sharedExpenseId: string | null;
    settlementId: string | null;
    /** Set when it moved money between the user's own wallets. It is final. */
    transferId: string | null;
}

export type GroupType = 'FLAT' | 'TRIP' | 'EVENT' | 'CUSTOM';

export interface GroupSummary {
    id: string;
    name: string;
    type: GroupType;
    currency: string;
    status: 'ACTIVE' | 'ARCHIVED';
}

export interface Member {
    id: string;
    userId: string;
    role: 'ADMIN' | 'MEMBER';
    user: Person;
}

export interface Group extends GroupSummary {
    members: Member[];
}

export interface Bill {
    id: string;
    amount: string;
    description: string;
    category: string | null;
    date: string;
    payerId: string;
    /** Also here when this person has left the group since. */
    payer: { userId: string; user: Omit<Person, 'id'> };
    createdById: string;
    splits: { memberId: string; amountOwed: string }[];
}

export interface Balances {
    balances: { memberId: string; amount: number; user: Person }[];
    suggestedPayments: { fromId: string; toId: string; amount: number; fromUser: Person; toUser: Person }[];
}

export interface Settlement {
    id: string;
    ledgerId: string;
    amount: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    createdAt: string;
    ledger: { name: string; currency: string };
    payer: { id: string; user: Person };
    payee: { id: string; user: Person };
}

export interface ReportSummary {
    months: { month: string; income: string; expense: string }[];
    categories: { month: string; category: string; amount: string }[];
}
