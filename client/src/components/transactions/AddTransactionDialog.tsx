import { useState } from 'react';
import axios from 'axios';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { X, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils'; // Keep utility usage

interface WalletData {
    id: string;
    name: string;
}

interface AddTransactionDialogProps {
    isOpen: boolean;
    onClose: () => void;
    initialData?: {
        id: string;
        type: 'EXPENSE' | 'INCOME';
        amount: string;
        walletId: string;
        description?: string;
    } | null;
}

export default function AddTransactionDialog({ isOpen, onClose, initialData }: AddTransactionDialogProps) {
    const queryClient = useQueryClient();
    const [type, setType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
    const [amount, setAmount] = useState('');
    const [walletId, setWalletId] = useState('');
    const [description, setDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Fetch Wallets for Select
    const { data: wallets } = useQuery<WalletData[]>({
        queryKey: ['wallets'],
        queryFn: async () => {
            const res = await axios.get('/api/wallets');
            return res.data;
        },
        enabled: isOpen,
    });

    // Populate form when dialog opens with data
    if (isOpen && initialData && amount === '' && !loading) {
        // Only set if we haven't touched it (simplified logic, better to use useEffect)
    }

    // Better approach: Use useEffect to sync props to state when opening
    useState(() => {
        // This runs only on mount, need check
    });

    // Let's use an effect to reset/set form when isOpen changes
    const [prevIsOpen, setPrevIsOpen] = useState(false);
    if (isOpen !== prevIsOpen) {
        setPrevIsOpen(isOpen);
        if (isOpen) {
            if (initialData) {
                setType(initialData.type);
                setAmount(initialData.amount);
                setWalletId(initialData.walletId);
                setDescription(initialData.description || '');
            } else {
                // Reset for add mode
                setType('EXPENSE');
                setAmount('');
                setWalletId('');
                setDescription('');
            }
            setError('');
        }
    }

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            if (initialData) {
                await axios.patch(`/api/transactions/${initialData.id}`, {
                    walletId,
                    type,
                    amount: parseFloat(amount),
                    description,
                });
            } else {
                await axios.post('/api/transactions', {
                    walletId,
                    type,
                    amount: parseFloat(amount),
                    description,
                });
            }

            // Invalidate queries to refresh lists
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['wallets'] }); // Balances change
            onClose();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to save transaction');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-lg bg-card rounded-xl border border-border shadow-xl p-6 relative">
                <button
                    onClick={onClose}
                    className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
                >
                    <X className="h-5 w-5" />
                </button>

                <h2 className="text-xl font-semibold mb-6">{initialData ? 'Edit Transaction' : 'Add Transaction'}</h2>

                {error && <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md mb-4">{error}</div>}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <button
                            type="button"
                            onClick={() => setType('EXPENSE')}
                            className={cn(
                                "py-2 rounded-md font-medium text-sm border transition-colors",
                                type === 'EXPENSE'
                                    ? "bg-destructive/10 text-destructive border-destructive/20"
                                    : "bg-secondary text-muted-foreground border-transparent hover:bg-secondary/80"
                            )}
                        >
                            Expense
                        </button>
                        <button
                            type="button"
                            onClick={() => setType('INCOME')}
                            className={cn(
                                "py-2 rounded-md font-medium text-sm border transition-colors",
                                type === 'INCOME'
                                    ? "bg-green-100 text-green-700 border-green-200"
                                    : "bg-secondary text-muted-foreground border-transparent hover:bg-secondary/80"
                            )}
                        >
                            Income
                        </button>
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Amount</label>
                        <input
                            type="number"
                            step="0.01"
                            required
                            placeholder="0.00"
                            className="w-full rounded-md border border-input bg-background px-3 py-2"
                            value={amount}
                            onChange={e => setAmount(e.target.value)}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Paying From / To Wallet</label>
                        <select
                            required
                            className="w-full rounded-md border border-input bg-background px-3 py-2"
                            value={walletId}
                            onChange={e => setWalletId(e.target.value)}
                        >
                            <option value="">Select Wallet</option>
                            {wallets?.map(w => (
                                <option key={w.id} value={w.id}>{w.name}</option>
                            ))}
                        </select>
                        {wallets?.length === 0 && (
                            <p className="text-xs text-muted-foreground mt-1">No wallets found. Create one first.</p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Description</label>
                        <input
                            type="text"
                            placeholder="Groceries, Rent, Salary..."
                            className="w-full rounded-md border border-input bg-background px-3 py-2"
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                        />
                    </div>

                    <div className="pt-2">
                        <button
                            type="submit"
                            disabled={loading || !walletId}
                            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-primary-foreground bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50"
                        >
                            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Save Transaction'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
