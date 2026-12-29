import { Link } from 'react-router-dom';
import { Banknote, ChevronRight, CreditCard, Landmark, Smartphone } from 'lucide-react';
import { formatMoney } from '@/lib/format';
import { WALLET_TYPES } from '@/lib/labels';
import type { Wallet } from '@/types';

const ICONS = { CASH: Banknote, BANK: Landmark, UPI: Smartphone, CREDIT_CARD: CreditCard };

/** Opens the wallet's transactions. */
export function WalletCard({ wallet }: { wallet: Wallet }) {
    const Icon = ICONS[wallet.type];
    return (
        <li>
            <Link
                to="/transactions"
                state={{ walletId: wallet.id }}
                className="flex min-h-20 items-center gap-3 rounded-xl bg-card p-4 ring-1 ring-border outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
            >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"><Icon className="size-5" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-muted-foreground">{wallet.name} · {WALLET_TYPES[wallet.type]}</span>
                    <span className="block text-lg font-semibold tabular-nums wrap-anywhere">{formatMoney(wallet.balance, wallet.currency)}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
        </li>
    );
}
