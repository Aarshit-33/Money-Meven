import type { Person } from '@/types';

export function formatMoney(amount: number | string, currency = 'INR'): string {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(amount));
}

/** Short amounts for chart axes, such as ₹1.5L. */
export function formatShortMoney(amount: number, currency = 'INR'): string {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(amount);
}

/** Adds money in whole paise, because 0.1 + 0.2 is not exactly 0.3. */
export function sumMoney(amounts: (number | string)[]): number {
    return amounts.reduce<number>((sum, amount) => sum + Math.round(Number(amount) * 100), 0) / 100;
}

const dayFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function formatDay(date: string): string {
    const day = dayFormat.format(new Date(date));
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (day === dayFormat.format(new Date())) return 'Today';
    if (day === dayFormat.format(yesterday)) return 'Yesterday';
    return day;
}

/** "2026-12" becomes "Dec 2026", or "Dec" when short. */
export function formatMonth(month: string, length: 'short' | 'full' = 'full'): string {
    const [year, number] = month.split('-').map(Number);
    return new Intl.DateTimeFormat('en-IN', { month: 'short', year: length === 'full' ? 'numeric' : undefined }).format(new Date(year, number - 1));
}

export function personName(person: Omit<Person, 'id'>): string {
    return person.name?.trim() || person.username;
}

export function initials(person: Person): string {
    const words = personName(person).split(/\s+/);
    return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
}
