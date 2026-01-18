import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { Wallet, ArrowUpRight, ArrowDownRight, DollarSign, Activity } from 'lucide-react';
import { cn } from '../../lib/utils'; // Keep utility usage

interface WalletData {
    id: string;
    name: string;
    balance: string; // Decimal comes as string
    type: string;
}

interface TransactionData {
    id: string;
    amount: string;
    type: 'INCOME' | 'EXPENSE' | 'TRANSFER_IN' | 'TRANSFER_OUT';
    description?: string;
    category?: string;
    date: string;
}

export default function DashboardPage() {
    // Fetch Wallets
    const { data: wallets, isLoading: walletsLoading } = useQuery<WalletData[]>({
        queryKey: ['wallets'],
        queryFn: async () => {
            const res = await axios.get('/api/wallets');
            return res.data;
        },
    });

    // Fetch Transactions (All for now, ideally limit 5 from backend)
    const { data: transactions, isLoading: transactionsLoading } = useQuery<TransactionData[]>({
        queryKey: ['transactions'],
        queryFn: async () => {
            const res = await axios.get('/api/transactions');
            return res.data;
        },
    });

    // Calculations
    const totalBalance = wallets?.reduce((acc, w) => acc + parseFloat(w.balance), 0) || 0;

    const currentMonth = new Date().getMonth();
    const monthlySpend = transactions
        ?.filter(t => {
            const d = new Date(t.date);
            return d.getMonth() === currentMonth && t.type === 'EXPENSE';
        })
        .reduce((acc, t) => acc + parseFloat(t.amount), 0) || 0;

    const monthlyIncome = transactions
        ?.filter(t => {
            const d = new Date(t.date);
            return d.getMonth() === currentMonth && t.type === 'INCOME';
        })
        .reduce((acc, t) => acc + parseFloat(t.amount), 0) || 0;

    const recentTransactions = transactions?.slice(0, 5) || [];

    if (walletsLoading || transactionsLoading) {
        return <div className="p-10">Loading Dashboard...</div>;
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="p-6 bg-card rounded-xl border shadow-sm">
                    <div className="flex items-center justify-between space-y-0 pb-2">
                        <h3 className="text-sm font-medium text-muted-foreground">Total Balance</h3>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="text-2xl font-bold">${totalBalance.toFixed(2)}</div>
                </div>

                <div className="p-6 bg-card rounded-xl border shadow-sm">
                    <div className="flex items-center justify-between space-y-0 pb-2">
                        <h3 className="text-sm font-medium text-muted-foreground">Monthly Spend</h3>
                        <ArrowDownRight className="h-4 w-4 text-destructive" />
                    </div>
                    <div className="text-2xl font-bold text-destructive">-${monthlySpend.toFixed(2)}</div>
                </div>

                <div className="p-6 bg-card rounded-xl border shadow-sm">
                    <div className="flex items-center justify-between space-y-0 pb-2">
                        <h3 className="text-sm font-medium text-muted-foreground">Monthly Income</h3>
                        <ArrowUpRight className="h-4 w-4 text-green-500" />
                    </div>
                    <div className="text-2xl font-bold text-green-500">+${monthlyIncome.toFixed(2)}</div>
                </div>

                <div className="p-6 bg-card rounded-xl border shadow-sm">
                    <div className="flex items-center justify-between space-y-0 pb-2">
                        <h3 className="text-sm font-medium text-muted-foreground">Active Wallets</h3>
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="text-2xl font-bold">{wallets?.length || 0}</div>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                {/* Recent Activity */}
                <div className="col-span-4 bg-card rounded-xl border shadow-sm">
                    <div className="p-6">
                        <div className="flex items-center justify-between">
                            <h3 className="font-semibold text-lg">Recent Transactions</h3>
                            <Activity className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="mt-4 space-y-4">
                            {recentTransactions.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No transactions yet.</p>
                            ) : (
                                recentTransactions.map((t) => (
                                    <div key={t.id} className="flex items-center justify-between border-b border-border pb-2 last:border-0 last:pb-0">
                                        <div className="flex items-center gap-4">
                                            <div className={cn(
                                                "h-9 w-9 rounded-full flex items-center justify-center border",
                                                t.type === 'INCOME' ? "bg-green-100 border-green-200 text-green-700" : "bg-red-100 border-red-200 text-red-700"
                                            )}>
                                                {t.type === 'INCOME' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium leading-none">{t.description || t.type}</p>
                                                <p className="text-xs text-muted-foreground">{new Date(t.date).toLocaleDateString()}</p>
                                            </div>
                                        </div>
                                        <div className={cn(
                                            "font-semibold",
                                            t.type === 'INCOME' ? "text-green-600" : "text-foreground"
                                        )}>
                                            {t.type === 'INCOME' ? '+' : '-'}${parseFloat(t.amount).toFixed(2)}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                {/* Wallets List (Quick View) */}
                <div className="col-span-3 bg-card rounded-xl border shadow-sm">
                    <div className="p-6">
                        <h3 className="font-semibold text-lg mb-4">My Wallets</h3>
                        <div className="space-y-4">
                            {wallets?.slice(0, 3).map((w) => (
                                <div key={w.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/20">
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                            <Wallet className="h-4 w-4" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium">{w.name}</p>
                                            <p className="text-xs text-muted-foreground capitalize">{w.type.toLowerCase()}</p>
                                        </div>
                                    </div>
                                    <div className="font-bold">
                                        ${parseFloat(w.balance).toFixed(2)}
                                    </div>
                                </div>
                            ))}
                            {(!wallets || wallets.length === 0) && <p className="text-sm text-muted-foreground">No wallets found.</p>}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
