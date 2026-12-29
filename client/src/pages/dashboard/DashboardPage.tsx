import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, HandCoins, Receipt, Wallet as WalletIcon } from 'lucide-react';
import { useReport } from '@/api/reports';
import { usePendingSettlements } from '@/api/settlements';
import { useRecentTransactions } from '@/api/transactions';
import { useAllWallets, useWallets } from '@/api/wallets';
import { PageHeader, SectionTitle } from '@/components/page-header';
import { EmptyState, QueryView } from '@/components/states';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import AddWalletDialog from '@/components/wallets/AddWalletDialog';
import { WalletCard } from '@/components/wallets/WalletCard';
import { useUser } from '@/context/AuthContext';
import { totalsByCurrency } from '@/lib/currency';
import { formatMoney, personName } from '@/lib/format';
import type { Wallet } from '@/types';

export default function DashboardPage() {
    const user = useUser();
    const wallets = useWallets();
    const [addingWallet, setAddingWallet] = useState(false);

    return (
        <>
            <PageHeader title={`Hello, ${personName(user).split(' ')[0]}`} />
            <PendingNotice />
            <QueryView query={wallets} data={wallets.data} loading={<Skeleton className="h-40 rounded-2xl" />}>
                {(list) => list.length === 0 ? (
                    <EmptyState icon={WalletIcon} title="Start with your first wallet" description="Add your bank account, UPI or cash. Then every expense and income updates its balance.">
                        <Button size="lg" onClick={() => setAddingWallet(true)}>Add a wallet</Button>
                    </EmptyState>
                ) : (
                    <div className="space-y-7">
                        <Overview wallets={list} />
                        <RecentTransactions />
                        <section>
                            <SectionTitle action={<Button variant="ghost" size="sm" asChild><Link to="/wallets">See all</Link></Button>}>Wallets</SectionTitle>
                            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {list.slice(0, 3).map((wallet) => <WalletCard key={wallet.id} wallet={wallet} />)}
                            </ul>
                        </section>
                    </div>
                )}
            </QueryView>
            {addingWallet && <AddWalletDialog onClose={() => setAddingWallet(false)} />}
        </>
    );
}

function PendingNotice() {
    const user = useUser();
    const waiting = usePendingSettlements().data?.filter((s) => s.payee.user.id === user.id) ?? [];
    if (waiting.length === 0) return null;
    return (
        <Link to="/settlements" className="mb-5 flex min-h-12 items-center gap-3 rounded-xl bg-accent px-4 py-3 text-sm font-medium text-accent-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <HandCoins className="size-5 shrink-0" aria-hidden />
            <span className="flex-1">
                {waiting.length === 1 ? `${personName(waiting[0].payer.user)} says they paid you. Is that right?` : `${waiting.length} payments are waiting for your answer`}
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden />
        </Link>
    );
}

function Overview({ wallets }: { wallets: Wallet[] }) {
    const [main, ...others] = totalsByCurrency(wallets);
    const month = useReport(1, main.currency).data?.months.at(-1);

    return (
        <section aria-label="Overview" className="rounded-2xl bg-primary p-5 text-primary-foreground">
            <h2 className="text-sm">Total balance</h2>
            <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums wrap-anywhere sm:text-4xl">{formatMoney(main.total, main.currency)}</p>
            {others.map(({ currency, total }) => <p key={currency} className="mt-1 text-lg font-medium tabular-nums">{formatMoney(total, currency)}</p>)}
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-white/20 pt-4">
                {([['Money in this month', month?.income], ['Money out this month', month?.expense]] as const).map(([label, amount]) => (
                    <div key={label}>
                        <dt className="text-sm">{label}</dt>
                        <dd className="mt-0.5 text-lg font-semibold tabular-nums wrap-anywhere">{amount === undefined ? '…' : formatMoney(amount, main.currency)}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

function RecentTransactions() {
    const wallets = useAllWallets().data;
    const recent = useRecentTransactions(5);
    return (
        <section>
            <SectionTitle action={<Button variant="ghost" size="sm" asChild><Link to="/transactions">See all</Link></Button>}>Recent transactions</SectionTitle>
            <QueryView query={recent} data={recent.data}>
                {(items) => items.length === 0 ? (
                    <EmptyState icon={Receipt} title="No transactions yet" description="Use Add transaction to record your first expense or income." />
                ) : (
                    <ul className="divide-y rounded-xl bg-card ring-1 ring-border">
                        {items.map((t) => <TransactionRow key={t.id} transaction={t} wallet={wallets?.find((w) => w.id === t.walletId)} />)}
                    </ul>
                )}
            </QueryView>
        </section>
    );
}
