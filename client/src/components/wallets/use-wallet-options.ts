import { useWallets } from '@/api/wallets';
import { formatMoney } from '@/lib/format';

/** Wallets for a picker. For group money, only the ones in the group's currency. */
export function useWalletOptions(currency?: string) {
    const { data, isPending, isError } = useWallets();
    const wallets = data?.filter((wallet) => !currency || wallet.currency === currency) ?? [];
    return {
        wallets,
        isPending,
        isError,
        options: wallets.map((w) => ({ value: w.id, label: `${w.name} (${formatMoney(w.balance, w.currency)})` })),
    };
}
