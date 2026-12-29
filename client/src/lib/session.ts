import type { User } from '@/types';

export interface Session {
    token: string;
    user: User;
}

export const TOKEN_KEY = 'token';
const USER_KEY = 'user';

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export function saveSession({ token, user: { id, email, username, name } }: Session) {
    localStorage.setItem(USER_KEY, JSON.stringify({ id, email, username, name }));
    localStorage.setItem(TOKEN_KEY, token);
}

export function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}

/** Restores the last login. Anything missing or damaged counts as logged out. */
export function loadSession(): Session | null {
    const token = getToken();
    const storedUser = localStorage.getItem(USER_KEY);
    if (token && storedUser) {
        try {
            const user = JSON.parse(storedUser) as User | null;
            if (user?.id) return { token, user };
        } catch {
            // Not valid JSON: fall through and start logged out.
        }
    }
    clearSession();
    return null;
}
