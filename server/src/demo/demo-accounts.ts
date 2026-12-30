import { ForbiddenException } from '@nestjs/common';
import { createHash } from 'node:crypto';

/** Turns a name into an id that is always the same, so an open screen keeps working after the sample data is renewed. */
export function demoId(key: string): string {
    const hex = createHash('sha256').update(`money-maven-demo:${key}`).digest('hex');
    return [hex.slice(0, 8), hex.slice(8, 12), `4${hex.slice(13, 16)}`, `8${hex.slice(17, 20)}`, hex.slice(20, 32)].join('-');
}

// Public on purpose: the demo screen shows it (client/src/lib/demo-accounts.ts).
export const DEMO_PASSWORD = 'demo-money';

// example.com is reserved, so these are nobody's real addresses.
export const DEMO_USERS = [
    { key: 'rahul', name: 'Rahul Mehta' },
    { key: 'priya', name: 'Priya Sharma' },
    { key: 'aman', name: 'Aman Verma' },
    { key: 'sneha', name: 'Sneha Iyer' },
].map(({ key, name }) => ({ id: demoId(key), name, email: `${key}@example.com`, username: `${key}.demo` }));

export const DEMO_USER_IDS = DEMO_USERS.map((user) => user.id);

/** Goes by the fixed id, not by the email address, so any other example.com account is a normal one. */
export function isDemoUser(userId: string): boolean {
    return DEMO_USER_IDS.includes(userId);
}

export function isDemoEmail(email: string): boolean {
    const clean = email.trim().toLowerCase();
    return DEMO_USERS.some((user) => user.email === clean);
}

/** Many visitors share these accounts, so one of them must not lock out or rename the others. */
export function rejectDemoAccount(userId: string) {
    if (isDemoUser(userId)) {
        throw new ForbiddenException("This is a shared demo account, so its name and password can't be changed.");
    }
}
