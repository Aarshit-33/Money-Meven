import { z } from 'zod';

const MAX_AMOUNT = 9_999_999_999.99;

/** Reads what people type, such as "1,500" or "₹ 1500.50". Anything else is not a number. */
export function parseAmount(text: string): number {
    const clean = text.replace(/[₹$,\s]/g, '');
    return /^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(clean) ? Number(clean) : NaN;
}

export const amountField = z
    .string()
    .trim()
    .min(1, 'Enter an amount')
    .refine((text) => !Number.isNaN(parseAmount(text)), { message: 'Enter a number with at most 2 decimals, such as 250.50', abort: true })
    .refine((text) => parseAmount(text) > 0, { message: 'The amount must be more than 0', abort: true })
    .refine((text) => parseAmount(text) <= MAX_AMOUNT, 'This amount is too large');

const FIRST_DAY = '2000-01-01';

/** Today or any date as the text a date picker uses, such as "2026-12-30", in the user's own time zone. */
export function toDay(date = new Date()): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The chosen day at the current time, so entries for one day stay in the order they were added. */
export function fromDay(day: string): string {
    const [year, month, date] = day.split('-').map(Number);
    const result = new Date();
    result.setFullYear(year, month - 1, date);
    return result.toISOString();
}

// Text in the form year-month-day sorts like a calendar, so it can be compared directly.
export const dayField = z
    .string()
    .min(1, 'Choose a date')
    .refine((day) => day === '' || day >= FIRST_DAY, 'Choose a date after 1 January 2000')
    .refine((day) => day <= toDay(), "The date can't be in the future");

/** Required text. The limits match the server's. */
export const textField = (what: string, max: number) =>
    z.string().trim().min(1, `Enter ${what}`).max(max, `Use at most ${max} characters`);

export const emailField = z.string().trim().min(1, 'Enter an email address').pipe(z.email('Enter a valid email address, such as asha@example.com'));

export const newPasswordField = z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters');
