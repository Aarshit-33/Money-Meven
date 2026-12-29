import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useLongList } from '@/hooks/use-long-list';
import type { Balances, Bill, Group, GroupSummary, GroupType } from '@/types';

export interface BillInput {
    description: string;
    category: string;
    payerId: string;
    /** Left out when it doesn't change. */
    date?: string;
    amount?: number;
    /** Left out to split equally. The server then shares it out to the last paisa. */
    splits?: { userId: string; amount: number }[];
    walletId?: string | null;
}

export function useGroups() {
    return useQuery({
        queryKey: ['groups'],
        queryFn: async () => (await api.get<GroupSummary[]>('/group-ledgers')).data,
    });
}

export function useGroup(groupId: string) {
    return useQuery({
        queryKey: ['groups', groupId],
        queryFn: async () => (await api.get<Group>(`/group-ledgers/${groupId}`)).data,
        enabled: groupId !== '',
    });
}

export function useBalances(groupId: string) {
    return useQuery({
        queryKey: ['groups', groupId, 'balances'],
        queryFn: async () => (await api.get<Balances>('/settlements/balances', { params: { ledgerId: groupId } })).data,
        enabled: groupId !== '',
    });
}

export function useBills(groupId: string) {
    return useLongList<Bill>('bills', '/shared-expenses', { ledgerId: groupId });
}

export function useCreateGroup() {
    return useMutation({
        mutationFn: async (group: { name: string; type: GroupType }) => (await api.post<GroupSummary>('/group-ledgers', group)).data,
    });
}

export function useAddMember(groupId: string) {
    return useMutation({ mutationFn: (email: string) => api.post(`/group-ledgers/${groupId}/members`, { email }) });
}

export function useSaveBill(groupId: string, billId?: string) {
    return useMutation({
        mutationFn: async (bill: BillInput) => {
            if (billId) await api.patch(`/shared-expenses/${billId}`, bill);
            else await api.post('/shared-expenses', { ...bill, ledgerId: groupId });
        },
    });
}

export function useDeleteBill() {
    return useMutation({ mutationFn: (id: string) => api.delete(`/shared-expenses/${id}`) });
}
