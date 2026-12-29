import type { GroupType, WalletType } from '@/types';

export const WALLET_TYPES: Record<WalletType, string> = {
    CASH: 'Cash',
    BANK: 'Bank account',
    UPI: 'UPI',
    CREDIT_CARD: 'Credit card',
};

export const GROUP_TYPES: Record<GroupType, string> = {
    FLAT: 'Flat or home',
    TRIP: 'Trip',
    EVENT: 'Event',
    CUSTOM: 'Other',
};

export const EXPENSE_CATEGORIES = ['Food', 'Groceries', 'Rent', 'Bills', 'Travel', 'Shopping', 'Health', 'Education', 'Entertainment', 'Other'];
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Interest', 'Gift', 'Refund', 'Other'];
