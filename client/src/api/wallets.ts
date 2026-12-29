import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Removal, Wallet, WalletType } from '@/types';

/** Also has the archived ones. Use it to show past entries, never to choose a wallet. */
export function useAllWallets() {
    return useQuery({ queryKey: ['wallets'], queryFn: loadWallets });
}

/** The wallets in use. */
export function useWallets() {
    return useQuery({ queryKey: ['wallets'], queryFn: loadWallets, select: onlyActive });
}

const loadWallets = async () => (await api.get<Wallet[]>('/wallets')).data;
const onlyActive = (wallets: Wallet[]) => wallets.filter((wallet) => !wallet.archivedAt);

export function useCreateWallet() {
    return useMutation({
        mutationFn: (wallet: { name: string; type: WalletType }) => api.post('/wallets', wallet),
    });
}

export function useRenameWallet(id: string) {
    return useMutation({ mutationFn: (name: string) => api.patch(`/wallets/${id}`, { name }) });
}

/** Call it with another wallet's id to move the balance there first. */
export function useDeleteWallet(id: string) {
    return useMutation({
        mutationFn: async (moveTo: string | undefined) => (await api.delete<Removal>(`/wallets/${id}`, { params: { moveTo } })).data,
    });
}

export function useRestoreWallet() {
    return useMutation({ mutationFn: (id: string) => api.post(`/wallets/${id}/restore`) });
}
