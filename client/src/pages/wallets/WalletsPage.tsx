import { useState } from 'react';
import { Pencil, Plus, Trash2, Wallet as WalletIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAllWallets, useRestoreWallet } from '@/api/wallets';
import { FormError } from '@/components/form-dialog';
import { PageHeader, SectionTitle } from '@/components/page-header';
import { RowMenu } from '@/components/row-menu';
import { EmptyState, QueryView } from '@/components/states';
import { Button } from '@/components/ui/button';
import AddWalletDialog from '@/components/wallets/AddWalletDialog';
import { WalletCard } from '@/components/wallets/WalletCard';
import { DeleteWalletDialog, RenameWalletDialog } from '@/components/wallets/WalletDialogs';
import { totalsByCurrency } from '@/lib/currency';
import { formatMoney } from '@/lib/format';
import type { Wallet } from '@/types';

type OpenDialog = { kind: 'add' } | { kind: 'rename' | 'delete'; wallet: Wallet } | null;

const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3';

export default function WalletsPage() {
    const wallets = useAllWallets();
    const [dialog, setDialog] = useState<OpenDialog>(null);
    const close = () => setDialog(null);
    const active = wallets.data?.filter((w) => !w.archivedAt) ?? [];
    const archived = wallets.data?.filter((w) => w.archivedAt) ?? [];
    const totals = totalsByCurrency(active).map(({ currency, total }) => formatMoney(total, currency));

    return (
        <>
            <PageHeader title="Wallets" description={totals.length > 0 && `Total: ${totals.join(' and ')}`}>
                <Button onClick={() => setDialog({ kind: 'add' })}><Plus aria-hidden /> Add wallet</Button>
            </PageHeader>
            <QueryView query={wallets} data={wallets.data}>
                {() => (
                    <div className="space-y-7">
                        {active.length === 0 ? (
                            <EmptyState icon={WalletIcon} title={archived.length ? 'No wallets in use' : 'No wallets yet'} description="Add your bank account, UPI, card or cash to start tracking." />
                        ) : (
                            <ul className={GRID}>
                                {active.map((wallet) => (
                                    <WalletCard key={wallet.id} wallet={wallet}>
                                        <RowMenu
                                            label={`Options for ${wallet.name}`}
                                            actions={[
                                                { name: 'Rename', icon: <Pencil />, onSelect: () => setDialog({ kind: 'rename', wallet }) },
                                                { name: 'Delete', icon: <Trash2 />, onSelect: () => setDialog({ kind: 'delete', wallet }), destructive: true },
                                            ]}
                                        />
                                    </WalletCard>
                                ))}
                            </ul>
                        )}
                        {archived.length > 0 && <ArchivedWallets wallets={archived} />}
                    </div>
                )}
            </QueryView>
            {dialog?.kind === 'add' && <AddWalletDialog onClose={close} />}
            {dialog?.kind === 'rename' && <RenameWalletDialog wallet={dialog.wallet} onClose={close} />}
            {dialog?.kind === 'delete' && <DeleteWalletDialog wallet={dialog.wallet} onClose={close} />}
        </>
    );
}

function ArchivedWallets({ wallets }: { wallets: Wallet[] }) {
    const restore = useRestoreWallet();
    return (
        <section>
            <SectionTitle>Archived</SectionTitle>
            <FormError error={restore.error} />
            <ul className={GRID}>
                {wallets.map((wallet) => (
                    <WalletCard key={wallet.id} wallet={wallet}>
                        <Button
                            variant="outline"
                            aria-label={`Restore ${wallet.name}`}
                            disabled={restore.isPending}
                            onClick={() => restore.mutate(wallet.id, { onSuccess: () => toast.success('Wallet restored') })}
                        >
                            Restore
                        </Button>
                    </WalletCard>
                ))}
            </ul>
        </section>
    );
}
