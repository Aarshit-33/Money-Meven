import { useMutation, useQuery } from '@tanstack/react-query';
import { api, getPage } from '@/lib/api';
import { useLongList } from '@/hooks/use-long-list';
import type { Settlement } from '@/types';

/** Payments waiting for an answer that you sent or received. */
export function usePendingSettlements() {
    return useQuery({
        queryKey: ['settlements', 'pending'],
        queryFn: async () => (await getPage<Settlement>('/settlements', { status: 'PENDING', limit: 100 })).items,
    });
}

/** Every settlement in one group, or your own from all groups. */
export function useSettlements(groupId?: string) {
    return useLongList<Settlement>('settlements', '/settlements', { ledgerId: groupId });
}

export function useRecordPayment() {
    return useMutation({
        mutationFn: (payment: { ledgerId: string; payeeId: string; amount: number; walletId?: string }) => api.post('/settlements', payment),
    });
}

export function useAnswerSettlement() {
    return useMutation({
        mutationFn: ({ id, ...answer }: { id: string; status: 'APPROVED' | 'REJECTED'; walletId?: string }) => api.patch(`/settlements/${id}`, answer),
    });
}
