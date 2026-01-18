import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Plus, Search, Filter, Edit2, Trash2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import AddTransactionDialog from '../../components/transactions/AddTransactionDialog';
import ConfirmationDialog from '../../components/ui/ConfirmationDialog';

interface TransactionData {
    id: string;
    amount: string;
    type: 'INCOME' | 'EXPENSE';
    description?: string;
    date: string;
    walletId: string;
}

export default function TransactionsPage() {
    const queryClient = useQueryClient();
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [filter, setFilter] = useState('');
    const [editingTransaction, setEditingTransaction] = useState<TransactionData | null>(null);

    const [confirmOpen, setConfirmOpen] = useState(false);
    const [transactionToDelete, setTransactionToDelete] = useState<{ id: string, description: string } | null>(null);

    const { data: transactions, isLoading } = useQuery<TransactionData[]>({
        queryKey: ['transactions'],
        queryFn: async () => {
            const res = await axios.get('/api/transactions');
            return res.data;
        },
    });

    const filteredTransactions = transactions?.filter(t =>
        (t.description?.toLowerCase() || '').includes(filter.toLowerCase())
    ) || [];

    const handleEdit = (transaction: TransactionData) => {
        setEditingTransaction(transaction);
        setIsAddOpen(true);
    };

    const handleDeleteClick = (id: string, description: string) => {
        setTransactionToDelete({ id, description });
        setConfirmOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!transactionToDelete) return;

        try {
            await axios.delete(`/api/transactions/${transactionToDelete.id}`);
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['wallets'] });
        } catch (error) {
            console.error('Failed to delete transaction:', error);
            // alert('Failed to delete transaction'); // Could use toast
        }
    };

    const handleClose = () => {
        setIsAddOpen(false);
        setEditingTransaction(null);
    };


    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-3xl font-bold tracking-tight">Transactions</h2>
                <button
                    onClick={() => setIsAddOpen(true)}
                    className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
                >
                    <Plus className="mr-2 h-4 w-4" /> Add Transaction
                </button>
            </div>

            <div className="flex items-center space-x-2">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <input
                        type="text"
                        placeholder="Search transactions..."
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pl-9 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    />
                </div>
                <button className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2">
                    <Filter className="mr-2 h-4 w-4" /> Filter
                </button>
            </div>

            <div className="rounded-md border border-border bg-card">
                <div className="p-6">
                    {isLoading ? (
                        <div>Loading transactions...</div>
                    ) : filteredTransactions.length === 0 ? (
                        <div className="text-center py-10 text-muted-foreground">
                            No transactions found.
                        </div>
                    ) : (
                        <div className="relative w-full overflow-auto">
                            <table className="w-full caption-bottom text-sm">
                                <thead>
                                    <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                                        <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Date</th>
                                        <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Description</th>
                                        <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Type</th>
                                        <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Amount</th>
                                        <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredTransactions.map((t) => (
                                        <tr key={t.id} className="group border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                                            <td className="p-4 align-middle">{new Date(t.date).toLocaleDateString()}</td>
                                            <td className="p-4 align-middle">{t.description || '-'}</td>
                                            <td className="p-4 align-middle">
                                                <span className={cn(
                                                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                                                    t.type === 'INCOME' ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                                                )}>
                                                    {t.type}
                                                </span>
                                            </td>
                                            <td className={cn(
                                                "p-4 align-middle text-right font-medium",
                                                t.type === 'INCOME' ? "text-green-600" : ""
                                            )}>
                                                {t.type === 'INCOME' ? '+' : '-'}${parseFloat(t.amount).toFixed(2)}
                                            </td>
                                            <td className="p-4 align-middle text-right flex justify-end gap-1">
                                                <button
                                                    onClick={() => handleEdit(t)}
                                                    className="opacity-0 group-hover:opacity-100 transition-opacity p-2 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground"
                                                    title="Edit"
                                                >
                                                    <Edit2 className="h-4 w-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteClick(t.id, t.description || '')}
                                                    className="opacity-0 group-hover:opacity-100 transition-opacity p-2 hover:bg-destructive/10 rounded-md text-muted-foreground hover:text-destructive"
                                                    title="Delete"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            <AddTransactionDialog
                isOpen={isAddOpen}
                onClose={handleClose}
                initialData={editingTransaction}
            />

            <ConfirmationDialog
                isOpen={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleConfirmDelete}
                title="Delete Transaction"
                message={`Are you sure you want to delete "${transactionToDelete?.description || 'this transaction'}"? This will revert the balance effect on your wallet.`}
                confirmText="Delete"
                variant="danger"
            />
        </div>
    );
}
