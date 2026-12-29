import axios from 'axios';
import { getToken } from './session';

export const api = axios.create({ baseURL: '/api', timeout: 15_000 });

let onSessionExpired = () => {};
export function setSessionExpiredHandler(handler: () => void) {
    onSessionExpired = handler;
}

api.interceptors.request.use((config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

api.interceptors.response.use(undefined, (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
        const token = getToken();
        // A wrong password on the login page has no token. A late answer to an old login has a different one.
        if (token && error.config?.headers.Authorization === `Bearer ${token}`) onSessionExpired();
    }
    return Promise.reject(error);
});

export interface Page<T> {
    items: T[];
    total: number;
}

/** Loads one part of a long list. The server sends the full count in a header. */
export async function getPage<T>(url: string, params: Record<string, string | number | undefined>): Promise<Page<T>> {
    const res = await api.get<T[]>(url, { params });
    return { items: res.data, total: Number(res.headers['x-total-count'] ?? res.data.length) };
}
