import { useState } from 'react';
import axios from 'axios';
import { useQueryClient } from '@tanstack/react-query';
import { X, Loader2 } from 'lucide-react';

interface AddWalletDialogProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function AddWalletDialog({ isOpen, onClose }: AddWalletDialogProps) {
    const queryClient = useQueryClient();
    const [name, setName] = useState('');
    const [type, setType] = useState('CASH'); // Default
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await axios.post('/api/wallets', {
                name,
                type,
                currency: 'USD', // Hardcoded for V1
            });

            queryClient.invalidateQueries({ queryKey: ['wallets'] });
            onClose();
            setName('');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to create wallet');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-md bg-card rounded-xl border border-border shadow-xl p-6 relative">
                <button
                    onClick={onClose}
                    className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
                >
                    <X className="h-5 w-5" />
                </button>

                <h2 className="text-xl font-semibold mb-6">Create Wallet</h2>

                {error && <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md mb-4">{error}</div>}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Wallet Name</label>
                        <input
                            type="text"
                            required
                            placeholder="e.g. Main Stashes, Chase Bank"
                            className="w-full rounded-md border border-input bg-background px-3 py-2"
                            value={name}
                            onChange={e => setName(e.target.value)}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Type</label>
                        <select
                            className="w-full rounded-md border border-input bg-background px-3 py-2"
                            value={type}
                            onChange={e => setType(e.target.value)}
                        >
                            <option value="CASH">Cash</option>
                            <option value="BANK">Bank Account</option>
                            <option value="CREDIT_CARD">Credit Card</option>
                        </select>
                    </div>

                    <div className="pt-2">
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-primary-foreground bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50"
                        >
                            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Create Wallet'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
