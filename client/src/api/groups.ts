import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useLongList } from '@/hooks/use-long-list';
import type { Balances, Bill, Group, GroupSummary, GroupType, Removal } from '@/types';

export interface BillInput {
    description: string;
    category: string;
    payerId?: string;
    /** Left out when it doesn't change. */
    date?: string;
    amount?: number;
    /** Left out to split equally. The server then shares it out to the last paisa. */
    splits?: { userId: string; amount: number }[];
    walletId?: string | null;
}

/** Also has the archived ones, which nobody can change. */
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

export function useRenameGroup(groupId: string) {
    return useMutation({ mutationFn: (name: string) => api.patch(`/group-ledgers/${groupId}`, { name }) });
}

export function useDeleteGroup() {
    return useMutation({ mutationFn: async (groupId: string) => (await api.delete<Removal>(`/group-ledgers/${groupId}`)).data });
}

export function useReopenGroup() {
    return useMutation({ mutationFn: (groupId: string) => api.post(`/group-ledgers/${groupId}/reopen`) });
}

export function useAddMember(groupId: string) {
    return useMutation({ mutationFn: (email: string) => api.post(`/group-ledgers/${groupId}/members`, { email }) });
}

/** With the user's own member id, they leave the group. */
export function useRemoveMember(groupId: string) {
    return useMutation({ mutationFn: (memberId: string) => api.delete(`/group-ledgers/${groupId}/members/${memberId}`) });
}

export function useMakeAdmin(groupId: string) {
    return useMutation({ mutationFn: (memberId: string) => api.post(`/group-ledgers/${groupId}/members/${memberId}/make-admin`) });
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
