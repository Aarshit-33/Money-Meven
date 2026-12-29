import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Wallet, WalletType } from '@/types';

export function useWallets() {
    return useQuery({
        queryKey: ['wallets'],
        queryFn: async () => (await api.get<Wallet[]>('/wallets')).data,
    });
}

export function useCreateWallet() {
    return useMutation({
        mutationFn: (wallet: { name: string; type: WalletType }) => api.post('/wallets', wallet),
    });
}
