import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Pencil, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { useDeleteTransaction, useTransactions } from '@/api/transactions';
import { useAllWallets } from '@/api/wallets';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RowMenu } from '@/components/row-menu';
import { EmptyState, QueryView } from '@/components/states';
import AddTransactionDialog from '@/components/transactions/AddTransactionDialog';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import ConfirmationDialog from '@/components/ui/ConfirmationDialog';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useDebounced } from '@/hooks/use-debounced';
import { formatDay, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Transaction } from '@/types';

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'delete'; transaction: Transaction } | null;

/** The list is already sorted by date, so neighbours with the same day belong together. */
function groupByDay(items: Transaction[]) {
    const days: { day: string; items: Transaction[] }[] = [];
    for (const item of items) {
        const day = formatDay(item.date);
        if (days.at(-1)?.day === day) days.at(-1)!.items.push(item);
        else days.push({ day, items: [item] });
    }
    return days;
}

export default function TransactionsPage() {
    const cameFromWallet = (useLocation().state as { walletId?: string } | null)?.walletId ?? '';
    const [walletId, setWalletId] = useState(cameFromWallet);
    const [type, setType] = useState('');
    const [search, setSearch] = useState('');
    const [dialog, setDialog] = useState<OpenDialog>(null);
    const text = useDebounced(search.trim());

    const wallets = useAllWallets().data;
    const list = useTransactions({ walletId, type, search: text });
    const remove = useDeleteTransaction();
    const days = useMemo(() => groupByDay(list.items ?? []), [list.items]);
    // Group payments change only in the group. Moves between wallets and entries of an archived wallet are final.
    const isLocked = (t: Transaction) => Boolean(t.sharedExpenseId || t.settlementId || t.transferId || wallets?.find((w) => w.id === t.walletId)?.archivedAt);
    const isFiltered = Boolean(walletId || type || text);

    const clearFilters = () => {
        setWalletId('');
        setType('');
        setSearch('');
    };

    return (
        <>
            <PageHeader title="Transactions" description={list.items && `${list.total.toLocaleString('en-IN')} ${isFiltered ? 'found' : 'in total'}`}>
                <Button className="max-lg:hidden" onClick={() => setDialog({ kind: 'add' })}><Plus aria-hidden /> Add transaction</Button>
            </PageHeader>

            <search className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-[2fr_1fr_1fr]">
                <InputGroup className="col-span-2 bg-card md:col-span-1">
                    <InputGroupAddon><Search aria-hidden /></InputGroupAddon>
                    <InputGroupInput type="search" aria-label="Search notes and categories" placeholder="Search notes and categories" maxLength={100} value={search} onChange={(e) => setSearch(e.target.value)} />
                </InputGroup>
                <NativeSelect aria-label="Wallet" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                    <NativeSelectOption value="">All wallets</NativeSelectOption>
                    {wallets?.map((w) => <NativeSelectOption key={w.id} value={w.id}>{w.name}{w.archivedAt && ' (archived)'}</NativeSelectOption>)}
                </NativeSelect>
                <NativeSelect aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
                    <NativeSelectOption value="">All types</NativeSelectOption>
                    <NativeSelectOption value="EXPENSE">Expenses</NativeSelectOption>
                    <NativeSelectOption value="INCOME">Income</NativeSelectOption>
                    <NativeSelectOption value="TRANSFER_OUT">Money sent</NativeSelectOption>
                    <NativeSelectOption value="TRANSFER_IN">Money received</NativeSelectOption>
                </NativeSelect>
            </search>

            <QueryView query={list} data={list.items}>
                {(items) => items.length === 0 ? (
                    isFiltered ? (
                        <EmptyState title="Nothing found" description="Try another word or remove a filter.">
                            <Button variant="outline" onClick={clearFilters}>Clear filters</Button>
                        </EmptyState>
                    ) : (
                        <EmptyState icon={Receipt} title="No transactions yet" description="Record your first expense or income. It takes a few seconds.">
                            <Button onClick={() => setDialog({ kind: 'add' })}>Add transaction</Button>
                        </EmptyState>
                    )
                ) : (
                    <div className={cn('space-y-5 transition-opacity', list.isPlaceholderData && 'opacity-60')} aria-busy={list.isPlaceholderData}>
                        {days.map(({ day, items }) => (
                            // Days off screen are not drawn until needed, which keeps a very long list smooth.
                            <section key={day} className="[contain-intrinsic-size:auto_12rem] [content-visibility:auto]">
                                <h2 className="mb-1.5 text-sm font-medium text-muted-foreground">{day}</h2>
                                <ul className="divide-y rounded-xl border bg-card">
                                    {items.map((t) => (
                                        <TransactionRow key={t.id} transaction={t} wallet={wallets?.find((w) => w.id === t.walletId)}>
                                            {isLocked(t) ? <span className="w-11 shrink-0 pointer-fine:w-9" /> : (
                                                <RowMenu
                                                    label={`Options for ${t.description || t.category || 'this transaction'}`}
                                                    actions={[
                                                        ...(t.type === 'INCOME' || t.type === 'EXPENSE' ? [{ name: 'Edit', icon: <Pencil />, onSelect: () => setDialog({ kind: 'edit', transaction: t }) }] : []),
                                                        { name: 'Delete', icon: <Trash2 />, onSelect: () => setDialog({ kind: 'delete', transaction: t }), destructive: true },
                                                    ]}
                                                />
                                            )}
                                        </TransactionRow>
                                    ))}
                                </ul>
                            </section>
                        ))}
                        {!list.isPlaceholderData && <LoadMore list={list} />}
                    </div>
                )}
            </QueryView>

            {dialog?.kind === 'add' && <AddTransactionDialog walletId={walletId || undefined} onClose={() => setDialog(null)} />}
            {dialog?.kind === 'edit' && <AddTransactionDialog transaction={dialog.transaction} onClose={() => setDialog(null)} />}
            {dialog?.kind === 'delete' && (
                <ConfirmationDialog
                    title="Delete this transaction?"
                    message={`${dialog.transaction.description || dialog.transaction.category || 'This transaction'}, ${formatMoney(dialog.transaction.amount, wallets?.find((w) => w.id === dialog.transaction.walletId)?.currency)}. Your wallet balance will be corrected.`}
                    confirmText="Delete"
                    successMessage="Transaction deleted"
                    mutation={remove}
                    variables={dialog.transaction.id}
                    onClose={() => setDialog(null)}
                />
            )}
        </>
    );
}
