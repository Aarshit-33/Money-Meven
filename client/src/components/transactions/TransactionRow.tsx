import type { ReactNode } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, HandCoins, Users } from 'lucide-react';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Transaction, Wallet } from '@/types';

const TYPE_LABELS = { INCOME: 'Income', EXPENSE: 'Expense', TRANSFER_IN: 'Money received', TRANSFER_OUT: 'Money sent' };

export function TransactionRow({ transaction: t, wallet, children }: { transaction: Transaction; wallet?: Wallet; children?: ReactNode }) {
    const isIn = t.type === 'INCOME' || t.type === 'TRANSFER_IN';
    const Icon = t.settlementId ? HandCoins : t.sharedExpenseId ? Users : t.transferId ? ArrowLeftRight : isIn ? ArrowDownLeft : ArrowUpRight;
    const title = t.description || t.category || TYPE_LABELS[t.type];
    const source = t.settlementId ? 'Settlement' : t.sharedExpenseId ? 'Group bill' : t.transferId ? 'Between your wallets' : null;
    const details = [source, t.category !== title && t.category, wallet?.name].filter(Boolean).join(' · ');

    return (
        <li className="flex min-h-16 items-center gap-2.5 py-2.5 pr-1.5 pl-3 sm:gap-3 sm:pr-2 sm:pl-4">
            <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground', isIn && 'bg-income/10 text-income')}>
                <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-medium wrap-anywhere">{title}</p>
                <p className="line-clamp-2 text-sm text-muted-foreground wrap-anywhere">{details}</p>
            </div>
            <p className={cn('shrink-0 text-right font-medium tabular-nums', !children && 'pr-2', isIn && 'text-income')}>
                {isIn ? '+' : '−'}{formatMoney(t.amount, wallet?.currency)}
            </p>
            {children}
        </li>
    );
}
