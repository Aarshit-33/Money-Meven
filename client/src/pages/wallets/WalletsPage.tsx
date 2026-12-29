import { useState } from 'react';
import { Plus, Wallet as WalletIcon } from 'lucide-react';
import { useWallets } from '@/api/wallets';
import { PageHeader } from '@/components/page-header';
import { EmptyState, QueryView } from '@/components/states';
import { Button } from '@/components/ui/button';
import AddWalletDialog from '@/components/wallets/AddWalletDialog';
import { WalletCard } from '@/components/wallets/WalletCard';
import { totalsByCurrency } from '@/lib/currency';
import { formatMoney } from '@/lib/format';

export default function WalletsPage() {
    const wallets = useWallets();
    const [adding, setAdding] = useState(false);
    const totals = totalsByCurrency(wallets.data ?? []).map(({ currency, total }) => formatMoney(total, currency));

    return (
        <>
            <PageHeader title="Wallets" description={totals.length > 0 && `Total: ${totals.join(' and ')}`}>
                <Button onClick={() => setAdding(true)}><Plus aria-hidden /> Add wallet</Button>
            </PageHeader>
            <QueryView query={wallets} data={wallets.data}>
                {(list) => list.length === 0 ? (
                    <EmptyState icon={WalletIcon} title="No wallets yet" description="Add your bank account, UPI, card or cash to start tracking." />
                ) : (
                    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {list.map((wallet) => <WalletCard key={wallet.id} wallet={wallet} />)}
                    </ul>
                )}
            </QueryView>
            {adding && <AddWalletDialog onClose={() => setAdding(false)} />}
        </>
    );
}
