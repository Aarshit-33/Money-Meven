import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { User } from '@/types';

interface LoginResult {
    access_token: string;
    user: User;
}

export function useLogin() {
    return useMutation({
        mutationFn: async (data: { email: string; password: string }) => (await api.post<LoginResult>('/auth/login', data)).data,
    });
}

export function useSignup() {
    return useMutation({
        mutationFn: async (data: { name: string; username: string; email: string; password: string }) => (await api.post<LoginResult>('/auth/signup', data)).data,
    });
}

export function useUpdateProfile() {
    return useMutation({ mutationFn: async (name: string) => (await api.patch<User>('/users/me', { name })).data });
}

export function useChangePassword() {
    return useMutation({ mutationFn: (data: { currentPassword: string; newPassword: string }) => api.post('/users/me/password', data) });
}
