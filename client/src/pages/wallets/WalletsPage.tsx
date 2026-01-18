import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { Plus, Wallet as WalletIcon, CreditCard, Banknote } from 'lucide-react';
import AddWalletDialog from '../../components/wallets/AddWalletDialog';

interface WalletData {
    id: string;
    name: string;
    balance: string;
    type: string;
}

export default function WalletsPage() {
    const [isAddOpen, setIsAddOpen] = useState(false);

    const { data: wallets, isLoading } = useQuery<WalletData[]>({
        queryKey: ['wallets'],
        queryFn: async () => {
            const res = await axios.get('/api/wallets');
            return res.data;
        },
    });

    const getIcon = (type: string) => {
        switch (type) {
            case 'BANK': return <WalletIcon className="h-6 w-6" />;
            case 'CREDIT_CARD': return <CreditCard className="h-6 w-6" />;
            default: return <Banknote className="h-6 w-6" />;
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-3xl font-bold tracking-tight">Wallets</h2>
                <button
                    onClick={() => setIsAddOpen(true)}
                    className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
                >
                    <Plus className="mr-2 h-4 w-4" /> Create Wallet
                </button>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {isLoading ? (
                    <div>Loading wallets...</div>
                ) : wallets?.length === 0 ? (
                    <div className="col-span-full text-center py-10 text-muted-foreground bg-card rounded-lg border border-border">
                        No wallets found. Create one to get started.
                    </div>
                ) : (
                    wallets?.map(w => (
                        <div key={w.id} className="bg-card rounded-xl border border-border overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                            <div className="p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="h-12 w-12 rounded-full bg-secondary flex items-center justify-center text-primary">
                                        {getIcon(w.type)}
                                    </div>
                                    <span className="text-2xl font-bold">${parseFloat(w.balance).toFixed(2)}</span>
                                </div>
                                <div>
                                    <h3 className="font-semibold text-lg">{w.name}</h3>
                                    <p className="text-sm text-muted-foreground capitalize">{w.type.toLowerCase().replace('_', ' ')}</p>
                                </div>
                            </div>
                            <div className="bg-secondary/30 px-6 py-3 border-t border-border flex justify-between items-center text-sm">
                                <span className="text-muted-foreground">ID: {w.id.slice(0, 8)}...</span>
                                <button className="text-primary hover:underline font-medium">View Transactions</button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            <AddWalletDialog
                isOpen={isAddOpen}
                onClose={() => setIsAddOpen(false)}
            />
        </div>
    );
}
