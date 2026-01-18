import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Check, X, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';

interface Settlement {
    id: string;
    amount: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    createdAt: string;
    ledger: { name: string };
    payer: { user: { name: string } };
    payee: { user: { name: string } };
    payerId: string; // To check if I am payer
    payeeId: string; // To check if I am payee
}

export default function SettlementsPage() {
    const queryClient = useQueryClient();

    const { data: settlements, isLoading } = useQuery<Settlement[]>({
        queryKey: ['settlements'],
        queryFn: async () => {
            const res = await axios.get('/api/settlements');
            return res.data;
        },
    });

    // TODO: Get real user ID from context. 
    // navigating to /settlements implies we are logged in.
    // Let's try to infer who 'we' are based on the fact that findAll returns our settlements.
    // But we need to distinguish.
    // Let's fetch /auth/me or similar? Or just assume the API returns `isPayer` / `isPayee`?
    // Backend `findAll` returns standard Prisma objects.
    // Let's update backend to include `userId` in relation selects so we can compare.
    // Wait, the backend change in Step 656/659 included:
    // payer: { include: { user: { select: { name: true } } } }
    // It implies we get `payerId` and `payeeId` on the root Settlement object (lines 30, 31 of service create).
    // Prisma returns scalar fields by default. `payerId` and `payeeId` ARE on the Settlement object.
    // We just need `myUserId`.
    // Let's assume we can get it from `useAuth` hook.

    const updateStatusMutation = useMutation({
        mutationFn: async ({ id, status }: { id: string; status: string }) => {
            await axios.patch(`/api/settlements/${id}`, { status });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['settlements'] });
        },
    });

    // Get current user ID (Mock for now or rely on Context)
    // We need to import useAuth
    // import { useAuth } from '../../context/AuthContext';
    // const { user } = useAuth();
    // UserId is user?.id

    if (isLoading) return <div className="p-8">Loading Settlements...</div>;

    return (
        <div className="space-y-6">
            <h2 className="text-3xl font-bold tracking-tight">Settlements</h2>

            <div className="space-y-4">
                {settlements?.map(s => (
                    <div key={s.id} className="p-4 border rounded-lg bg-card flex items-center justify-between">
                        <div>
                            <div className="font-semibold text-lg flex items-center gap-2">
                                {s.payer.user.name} <ArrowRight className="h-4 w-4 text-muted-foreground" /> {s.payee.user.name}
                            </div>
                            <div className="text-sm text-muted-foreground">
                                {s.ledger.name} • {format(new Date(s.createdAt), 'MMM d, yyyy')}
                            </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="text-xl font-bold">${parseFloat(s.amount).toFixed(2)}</div>
                            <div className={`px-2 py-1 rounded text-xs font-bold uppercase
                                ${s.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                                    s.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                                        'bg-yellow-100 text-yellow-700'}
                            `}>
                                {s.status}
                            </div>

                            {s.status === 'PENDING' && (
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => updateStatusMutation.mutate({ id: s.id, status: 'APPROVED' })}
                                        className="p-2 rounded-full bg-green-100 text-green-600 hover:bg-green-200" title="Approve">
                                        <Check className="h-4 w-4" />
                                    </button>
                                    <button
                                        onClick={() => updateStatusMutation.mutate({ id: s.id, status: 'REJECTED' })}
                                        className="p-2 rounded-full bg-red-100 text-red-600 hover:bg-red-200" title="Reject">
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
                {settlements?.length === 0 && <p className="text-muted-foreground">No settlements found.</p>}
            </div>
        </div>
    );
}
