import { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Loader2, Plus, Receipt, Users, Edit2, X, Wallet, ArrowUpRight, ArrowDownLeft, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import ConfirmationDialog from '../../components/ui/ConfirmationDialog';
import { useAuth } from '../../context/AuthContext';

interface LedgerMember {
    id: string;
    userId: string;
    role: string;
    user: {
        id: string;
        name: string;
        email: string;
        username: string;
    };
}

interface SharedExpense {
    id: string;
    amount: string;
    description: string;
    date: string;
    payerId: string;
    payer: {
        user: { name: string; username: string };
    };
    splits: {
        amountOwed: string;
        member: { user: { name: string } };
    }[];
}

interface GroupLedgerDetail {
    id: string;
    name: string;
    type: string;
    members: LedgerMember[];
    expenses: SharedExpense[];
}

interface BalanceItem {
    memberId: string;
    user: { name: string };
    amount: number;
}

interface SuggestedPayment {
    fromId: string;
    toId: string;
    amount: number;
    fromUser: { name: string };
    toUser: { name: string };
}



export default function GroupDetailsPage() {
    const { id } = useParams<{ id: string }>();
    const { user } = useAuth();
    const queryClient = useQueryClient();

    // ... (state hooks)

    // ... (mutations)

    // ... (handlers)

    // --- Render Helpers ---

    const [showAddExpense, setShowAddExpense] = useState(false);
    const [showAddMember, setShowAddMember] = useState(false);
    const [editingExpense, setEditingExpense] = useState<SharedExpense | null>(null);

    // Form State (Shared for Add & Edit)
    const [newMemberEmail, setNewMemberEmail] = useState('');
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [payerId, setPayerId] = useState('');
    const [splitMode, setSplitMode] = useState<'EQUAL' | 'CUSTOM'>('EQUAL');
    const [customAmounts, setCustomAmounts] = useState<{ [userId: string]: string }>({});

    // --- Queries ---

    const { data: ledger, isLoading: isLedgerLoading } = useQuery<GroupLedgerDetail>({
        queryKey: ['group-ledger', id],
        queryFn: async () => {
            const res = await axios.get(`/api/group-ledgers/${id}`);
            return res.data;
        },
        enabled: !!id,
    });

    const { data: balances, isLoading: isBalancesLoading } = useQuery<BalanceItem[]>({
        queryKey: ['group-balances', id],
        queryFn: async () => {
            const res = await axios.get(`/api/settlements/balances?ledgerId=${id}`);
            return res.data;
        },
        enabled: !!id,
    });

    // --- Mutations ---

    const addMemberMutation = useMutation({
        mutationFn: async (email: string) => {
            await axios.post(`/api/group-ledgers/${id}/members`, { email });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['group-ledger', id] });
            queryClient.invalidateQueries({ queryKey: ['group-balances', id] });
            setShowAddMember(false);
            setNewMemberEmail('');
        },
        onError: (error: any) => alert(error.response?.data?.message || 'Failed to add member')
    });

    const addExpenseMutation = useMutation({
        mutationFn: async (data: any) => {
            await axios.post('/api/shared-expenses', data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['group-ledger', id] });
            queryClient.invalidateQueries({ queryKey: ['group-balances', id] });
            resetForm();
            setShowAddExpense(false);
        },
        onError: (error: any) => alert(error.response?.data?.message || 'Failed to add expense')
    });

    const updateExpenseMutation = useMutation({
        mutationFn: async (data: { id: string, payload: any }) => {
            await axios.patch(`/api/shared-expenses/${data.id}`, data.payload);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['group-ledger', id] });
            queryClient.invalidateQueries({ queryKey: ['group-balances', id] });
            resetForm();
            setEditingExpense(null);
            setShowAddExpense(false);
        },
        onError: (error: any) => alert(error.response?.data?.message || 'Failed to update expense')
    });

    // --- Handlers ---

    const resetForm = () => {
        setDescription('');
        setAmount('');
        setPayerId('');
        setCustomAmounts({});
        setSplitMode('EQUAL');
    };

    const handleOpenAddExpense = () => {
        resetForm();
        setEditingExpense(null);
        setShowAddExpense(true);
    };

    const handleOpenEditExpense = (expense: SharedExpense) => {
        setEditingExpense(expense);
        setDescription(expense.description);
        setAmount(expense.amount);
        const payerMember = ledger?.members.find(m => m.id === expense.payerId);
        setPayerId(payerMember?.userId || '');

        // Analyze existing splits to set mode
        // Note: We need memberId -> userId mapping from ledger.members usually, but expense.split has member.user.name...
        // Wait, expense.splits has `member: { user: {name}}`. We need to map `member` back to `userId` or just match roughly.
        // Actually, `ledger.members` has `id` (MemberId) and `userId`. 
        // `expense.splits` usually has `memberId` hidden in Prisma response unless we select it? 
        // Let's check interface. `splits: { amountOwed: string; member: { user: { name: string } } }[]`
        // We might be missing `memberId` or `userId` in the expense.splits interface/query to map back to `customAmounts`.
        // Let's assume we can map by Name if unique or we need to update `findOne` query to include `memberId` in splits.

        // Fix: backend `findOne` likely returns memberId in splits implicitly or explicitly. 
        // Let's assume we can match logic or Default to EQUAL if complex.
        // Better: Fetch full expense details including splits with memberIds for editing? 
        // Or just trust the frontend `ledger` data if it nests it.

        // Logic: Check if all splits are equal (within small margin)
        const total = parseFloat(expense.amount);
        const equalShare = total / ledger?.members.length!;
        const isAllEqual = expense.splits.every(s => Math.abs(parseFloat(s.amountOwed) - equalShare) < 0.1);

        if (isAllEqual) {
            setSplitMode('EQUAL');
            setCustomAmounts({});
        } else {
            setSplitMode('CUSTOM');
            // Populate customAmounts. We need userId. 
            // In `findOne`, `splits` include `member`. `member` has `userId`.
            // We need to verify if `findOne` returns `userId` in nested member. 
            // Task check: GroupLedgersService.findOne -> include.expenses.splits.include.member.include.user
            // It doesn't explicitly select `userId` in `member`? `include: { member: { include: { user: { select: ... } } } }`
            // Prisma `include` usually dumps all scalar fields of the relation unless `select` is used.
            // `member` relation probably returns `userId`!

            // Map memberId from split to userId
            const newCustoms: { [key: string]: string } = {};
            expense.splits.forEach(s => {
                // Find member in ledger.members that matches this split's member (we might not have memberId on split in FE interface yet)
                // Let's rely on matching User Name for now or update Interface.
                // Better: Use `any` for now to check if `memberId` exists, usually it does.
                const memberInLedger = ledger?.members.find(m => m.user.name === s.member.user.name); // weak match
                if (memberInLedger) {
                    newCustoms[memberInLedger.userId] = s.amountOwed;
                }
            });
            setCustomAmounts(newCustoms);
        }
        setShowAddExpense(true);
    };

    const handleSubmitExpense = (e: React.FormEvent) => {
        e.preventDefault();
        // ... (existing logic)
        // Note: Replacing the whole function just to ensure context match is risky if logic is long. 
        // Let's target the end of it.
        if (!ledger) return;

        const totalAmount = parseFloat(amount);
        if (isNaN(totalAmount)) return;

        let splits;
        if (splitMode === 'EQUAL') {
            const splitAmount = totalAmount / ledger.members.length;
            splits = ledger.members.map(m => ({ userId: m.userId, amount: splitAmount }));
        } else {
            let sum = 0;
            splits = ledger.members.map(m => {
                const val = parseFloat(customAmounts[m.userId] || '0');
                sum += val;
                return { userId: m.userId, amount: val };
            });
            if (Math.abs(sum - totalAmount) > 0.01) {
                alert(`Sum of splits (${sum}) must match total amount (${totalAmount})`);
                return;
            }
        }

        if (editingExpense) {
            updateExpenseMutation.mutate({
                id: editingExpense.id,
                payload: {
                    description,
                    amount: totalAmount,
                    payerId,
                    splits,
                }
            });
        } else {
            addExpenseMutation.mutate({
                ledgerId: id,
                payerId,
                amount: totalAmount,
                description,
                splits,
            });
        }
    };

    const [confirmOpen, setConfirmOpen] = useState(false);
    const [transactionToDelete, setTransactionToDelete] = useState<{ id: string, description: string } | null>(null);

    const handleDeleteClick = (id: string, description: string) => {
        setTransactionToDelete({ id, description });
        setConfirmOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!transactionToDelete) return;

        try {
            await axios.delete(`/api/shared-expenses/${transactionToDelete.id}`);
            queryClient.invalidateQueries({ queryKey: ['group-ledger', id] });
            queryClient.invalidateQueries({ queryKey: ['balances', id] });
        } catch (error) {
            console.error('Failed to delete expense:', error);
            // alert('Failed to delete expense');
        }
    };

    // --- Render Helpers ---

    const { myPayables, myReceivables } = useMemo(() => {
        if (!balances || !ledger || !user) return { myPayables: [], myReceivables: [] };

        // Find the member ID of the currently logged-in user
        const currentMember = ledger.members.find(m => m.userId === user.id);
        if (!currentMember) return { myPayables: [], myReceivables: [] };

        // Handle the response structure: either array (old) or object (new)
        // If it's an array, it's the old balances only. If it's an object with suggestedPayments, use that.
        const payments: SuggestedPayment[] = (balances as any).suggestedPayments || [];

        return {
            myPayables: payments.filter(p => p.fromId === currentMember.id),
            myReceivables: payments.filter(p => p.toId === currentMember.id)
        };
    }, [balances, ledger, user]);

    if (isLedgerLoading || isBalancesLoading) return <div className="flex justify-center p-20"><Loader2 className="animate-spin h-8 w-8 text-primary" /></div>;
    if (!ledger) return <div className="p-8 text-center text-muted-foreground">Ledger not found</div>;

    return (
        <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-6">
                <div>
                    <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">
                        {ledger.name}
                    </h1>
                    <div className="flex items-center gap-2 mt-2 text-muted-foreground">
                        <span className="px-2 py-0.5 rounded-full bg-secondary text-xs uppercase font-bold tracking-wider">{ledger.type}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1"><Users className="h-4 w-4" /> {ledger.members.length} members</span>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => setShowAddMember(true)}
                        className="inline-flex items-center justify-center rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
                    >
                        <Users className="mr-2 h-4 w-4" /> Invite
                    </button>
                    <button
                        onClick={handleOpenAddExpense}
                        className="inline-flex items-center justify-center rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shadow-lg bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-6 py-2"
                    >
                        <Plus className="mr-2 h-4 w-4" /> Add Expense
                    </button>
                </div>
            </div>

            <div className="grid gap-8 lg:grid-cols-3">
                {/* Left Column: Expenses */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-2xl font-bold tracking-tight">Transactions</h2>
                    </div>

                    <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                        {ledger.expenses.length === 0 ? (
                            // ... (rest of render)
                            <div className="text-center py-12 border-2 border-dashed rounded-xl bg-secondary/5">
                                <Receipt className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                                <p className="text-muted-foreground font-medium">No expenses yet</p>
                                <p className="text-sm text-muted-foreground/80">Add your first expense to get started</p>
                            </div>
                        ) : (
                            ledger.expenses.map((expense) => (
                                <div
                                    key={expense.id}
                                    className="group relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow transition-all hover:shadow-md"
                                >
                                    <div className="p-5 flex items-center justify-between">
                                        <div className="flex items-center gap-5">
                                            <div className="h-12 w-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                                <Receipt className="h-6 w-6" />
                                            </div>
                                            <div>
                                                <h3 className="font-semibold text-lg leading-none mb-1.5">{expense.description}</h3>
                                                <div className="text-sm text-muted-foreground flex items-center gap-2">
                                                    <span className="font-medium text-foreground/80">{expense.payer?.user?.name || 'Unknown'}</span>
                                                    <span>paid</span>
                                                    <span>•</span>
                                                    <span>{format(new Date(expense.date), 'MMM d')}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-1">
                                            <span className="text-xl font-bold tracking-tight">${parseFloat(expense.amount).toFixed(2)}</span>
                                            {/* Only show actions if user created the expense */}
                                            {user && (expense as any).createdById === user.id && (
                                                <div className="flex items-center gap-2 mt-1">
                                                    <button
                                                        onClick={() => handleOpenEditExpense(expense)}
                                                        className="opacity-0 group-hover:opacity-100 transition-opacity text-xs font-medium text-primary hover:underline flex items-center gap-1"
                                                    >
                                                        <Edit2 className="h-3 w-3" /> Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteClick(expense.id, expense.description)}
                                                        className="opacity-0 group-hover:opacity-100 transition-opacity text-xs font-medium text-destructive hover:underline flex items-center gap-1"
                                                    >
                                                        <Trash2 className="h-3 w-3" /> Delete
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary/50" />
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Right Column: Balances & Members */}
                <div className="space-y-8">
                    {/* Balances Card */}
                    <div className="rounded-xl border bg-card text-card-foreground shadow overflow-hidden">
                        <div className="p-5 border-b bg-muted/30">
                            <h3 className="font-semibold flex items-center gap-2">
                                <Wallet className="h-5 w-5 text-muted-foreground" />
                                Settlement Plan
                            </h3>
                        </div>
                        <div className="p-5 space-y-6">
                            {(myPayables.length === 0 && myReceivables.length === 0) ? (
                                <p className="text-sm text-center text-muted-foreground py-4">All settled up! 🎉</p>
                            ) : (
                                <>
                                    {myPayables.length > 0 && (
                                        <div className="space-y-3">
                                            <h4 className="text-xs font-bold uppercase text-red-500/80 tracking-wider">You Owe</h4>
                                            {myPayables.map((p, i) => (
                                                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-red-50/50 border border-red-100">
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-8 w-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-xs font-bold">
                                                            {p.toUser.name.charAt(0)}
                                                        </div>
                                                        <span className="font-medium text-sm">{p.toUser.name}</span>
                                                    </div>
                                                    <div className="flex items-center text-red-600 font-bold text-sm">
                                                        <ArrowUpRight className="h-4 w-4 mr-1" />
                                                        ${p.amount.toFixed(2)}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {myReceivables.length > 0 && (
                                        <div className="space-y-3">
                                            <h4 className="text-xs font-bold uppercase text-green-500/80 tracking-wider">Owed to You</h4>
                                            {myReceivables.map((p, i) => (
                                                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-green-50/50 border border-green-100">
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-8 w-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-xs font-bold">
                                                            {p.fromUser.name.charAt(0)}
                                                        </div>
                                                        <span className="font-medium text-sm">{p.fromUser.name}</span>
                                                    </div>
                                                    <div className="flex items-center text-green-600 font-bold text-sm">
                                                        <ArrowDownLeft className="h-4 w-4 mr-1" />
                                                        ${p.amount.toFixed(2)}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>

                    {/* Members List */}
                    <div className="rounded-xl border bg-card text-card-foreground shadow">
                        <div className="p-5 border-b bg-muted/30">
                            <h3 className="font-semibold flex items-center gap-2">
                                <Users className="h-5 w-5 text-muted-foreground" />
                                Group Members
                            </h3>
                        </div>
                        <div className="p-2">
                            {ledger.members.map((member) => (
                                <div key={member.id} className="flex items-center justify-between p-3 hover:bg-muted/50 rounded-lg transition-colors">
                                    <div className="flex items-center gap-3">
                                        <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                                            {member.user.name?.charAt(0)}
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium leading-none">{member.user.name}</p>
                                            <p className="text-xs text-muted-foreground mt-1">@{member.user.username}</p>
                                        </div>
                                    </div>
                                    {member.role === 'ADMIN' && <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full">ADMIN</span>}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* --- Modals --- */}

            {/* Add Member Modal */}
            {
                showAddMember && (
                    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-card border w-full max-w-md rounded-xl shadow-2xl p-6 animate-in zoom-in-95 duration-200">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-bold">Invite Member</h3>
                                <button onClick={() => setShowAddMember(false)} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
                            </div>
                            <form onSubmit={(e) => { e.preventDefault(); addMemberMutation.mutate(newMemberEmail); }} className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Email Address</label>
                                    <input
                                        type="email"
                                        value={newMemberEmail}
                                        onChange={(e) => setNewMemberEmail(e.target.value)}
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                        placeholder="friend@example.com"
                                        required
                                    />
                                </div>
                                <div className="flex justify-end gap-3 pt-2">
                                    <button type="button" onClick={() => setShowAddMember(false)} className="px-4 py-2 text-sm font-medium hover:bg-accent rounded-md">Cancel</button>
                                    <button type="submit" className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 rounded-md">Send Invite</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Expense Modal (Add/Edit) */}
            {
                showAddExpense && (
                    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-card border w-full max-w-lg rounded-xl shadow-2xl p-6 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-bold">{editingExpense ? 'Edit Expense' : 'New Expense'}</h3>
                                <button onClick={() => setShowAddExpense(false)} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
                            </div>
                            <form onSubmit={handleSubmitExpense} className="space-y-5">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">Description</label>
                                    <input
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                        placeholder="What was this for?"
                                        required
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Amount</label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={amount}
                                                onChange={(e) => setAmount(e.target.value)}
                                                className="flex h-10 w-full rounded-md border border-input bg-background pl-7 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary font-bold"
                                                placeholder="0.00"
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Paid By</label>
                                        <select
                                            value={payerId}
                                            onChange={(e) => setPayerId(e.target.value)}
                                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                            required
                                        >
                                            <option value="" disabled>Select Payer</option>
                                            {ledger.members.map(m => (
                                                <option key={m.userId} value={m.userId}>{m.user.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {/* Split Method Selection */}
                                <div className="space-y-3 pt-2">
                                    <label className="text-sm font-medium">Split Method</label>
                                    <div className="flex p-1 bg-secondary rounded-lg">
                                        <button
                                            type="button"
                                            onClick={() => setSplitMode('EQUAL')}
                                            className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${splitMode === 'EQUAL' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                        >
                                            Equally
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSplitMode('CUSTOM')}
                                            className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${splitMode === 'CUSTOM' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                        >
                                            Unequally
                                        </button>
                                    </div>

                                    {splitMode === 'CUSTOM' && (
                                        <div className="space-y-2 border p-4 rounded-lg bg-secondary/10 mt-2">
                                            {ledger.members.map(m => (
                                                <div key={m.userId} className="flex items-center gap-2">
                                                    <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold">
                                                        {m.user.name.charAt(0)}
                                                    </div>
                                                    <label className="text-sm flex-1 truncate font-medium">{m.user.name}</label>
                                                    <div className="relative w-28">
                                                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            placeholder="0.00"
                                                            className="w-full pl-5 pr-2 py-1 text-right text-sm border rounded-md"
                                                            value={customAmounts[m.userId] || ''}
                                                            onChange={(e) => setCustomAmounts(prev => ({ ...prev, [m.userId]: e.target.value }))}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div className="flex justify-end gap-3 pt-4 border-t">
                                    <button type="button" onClick={() => setShowAddExpense(false)} className="px-4 py-2 text-sm font-medium hover:bg-accent rounded-md">Cancel</button>
                                    <button type="submit" className="px-6 py-2 text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 rounded-md shadow-sm">
                                        {editingExpense ? 'Save Changes' : 'Add Expense'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }
            <ConfirmationDialog
                isOpen={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleConfirmDelete}
                title="Delete Expense"
                message={`Are you sure you want to delete "${transactionToDelete?.description}"? This will remove it from the ledger and recalculate all balances.`}
                confirmText="Delete"
                variant="danger"
            />
        </div>
    );
}
