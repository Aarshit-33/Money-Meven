import { useMutation, useQuery } from '@tanstack/react-query';
import { api, getPage } from '@/lib/api';
import { useLongList } from '@/hooks/use-long-list';
import type { Transaction, TransactionType } from '@/types';

export interface TransactionInput {
    walletId: string;
    type: TransactionType;
    amount: number;
    category: string;
    description: string;
    /** Left out when it doesn't change. */
    date?: string;
}

export interface TransactionFilters {
    walletId?: string;
    type?: string;
    search?: string;
}

export function useTransactions({ walletId, type, search }: TransactionFilters) {
    // Empty filters are left out, because the server would read them as real values.
    return useLongList<Transaction>('transactions', '/transactions', {
        walletId: walletId || undefined,
        type: type || undefined,
        search: search || undefined,
    }, { keepPrevious: true });
}

export function useRecentTransactions(limit: number) {
    return useQuery({
        queryKey: ['transactions', 'recent', limit],
        queryFn: async () => (await getPage<Transaction>('/transactions', { limit })).items,
    });
}

export function useSaveTransaction(id?: string) {
    return useMutation({
        mutationFn: (data: TransactionInput) => (id ? api.patch(`/transactions/${id}`, data) : api.post('/transactions', data)),
    });
}

export function useDeleteTransaction() {
    return useMutation({ mutationFn: (id: string) => api.delete(`/transactions/${id}`) });
}
