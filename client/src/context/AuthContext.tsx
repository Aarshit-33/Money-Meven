import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setSessionExpiredHandler } from '@/lib/api';
import { TOKEN_KEY, clearSession, getToken, loadSession, saveSession } from '@/lib/session';
import type { Session } from '@/lib/session';
import type { User } from '@/types';

interface AuthContextType {
    user: User | null;
    /** Why the last session ended, so the login page can explain it and return to the same screen. */
    endedBy: 'logout' | 'expired' | null;
    login: (token: string, user: User) => void;
    logout: () => void;
    updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const [session, setSession] = useState<Session | null>(loadSession);
    const [endedBy, setEndedBy] = useState<AuthContextType['endedBy']>(null);

    useEffect(() => {
        const end = (reason: 'logout' | 'expired') => {
            clearSession();
            // Otherwise the next person to log in here would briefly see this user's data.
            queryClient.clear();
            setEndedBy(reason);
            setSession(null);
        };
        setSessionExpiredHandler(() => end('expired'));

        // Logging out or switching accounts in another tab also applies here.
        const onStorage = (event: StorageEvent) => {
            if (event.key !== TOKEN_KEY && event.key !== null) return;
            if (!getToken()) return end('logout');
            queryClient.clear();
            setSession(loadSession());
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [queryClient]);

    const login = (token: string, user: User) => {
        // Saved before any screen loads, so its first request is already logged in.
        saveSession({ token, user });
        setEndedBy(null);
        setSession({ token, user });
    };

    const logout = () => {
        clearSession();
        queryClient.clear();
        setEndedBy('logout');
        setSession(null);
    };

    const updateUser = (user: User) => {
        if (!session) return;
        saveSession({ token: session.token, user });
        setSession({ token: session.token, user });
    };

    return (
        <AuthContext.Provider value={{ user: session?.user ?? null, endedBy, login, logout, updateUser }}>
            {children}
        </AuthContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

/** The logged-in user, for screens that can't be opened without one. */
// eslint-disable-next-line react-refresh/only-export-components
export function useUser(): User {
    const { user } = useAuth();
    if (!user) throw new Error('This screen needs a logged-in user');
    return user;
}
