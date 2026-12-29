import { sumMoney } from './format';
import type { Wallet } from '@/types';

/** Totals per currency, because rupees and dollars can't be added together. Rupees come first. */
export function totalsByCurrency(wallets: Wallet[]): { currency: string; total: number }[] {
    const currencies = [...new Set(wallets.map((w) => w.currency))].sort((a, b) => Number(b === 'INR') - Number(a === 'INR') || a.localeCompare(b));
    return currencies.map((currency) => ({
        currency,
        total: sumMoney(wallets.filter((w) => w.currency === currency).map((w) => w.balance)),
    }));
}
