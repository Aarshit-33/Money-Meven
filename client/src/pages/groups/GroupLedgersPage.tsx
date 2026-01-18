import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Plus, Users, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface GroupLedger {
    id: string;
    name: string;
    type: 'FLAT' | 'TRIP' | 'EVENT' | 'CUSTOM';
    currency: string;
}

export default function GroupLedgersPage() {
    const queryClient = useQueryClient();
    const [showCreate, setShowCreate] = useState(false);
    const [newName, setNewName] = useState('');
    const [newType, setNewType] = useState('TRIP');

    const { data: ledgers, isLoading } = useQuery<GroupLedger[]>({
        queryKey: ['group-ledgers'],
        queryFn: async () => {
            const res = await axios.get('/api/group-ledgers');
            return res.data;
        },
    });

    const createMutation = useMutation({
        mutationFn: async (data: { name: string; type: string }) => {
            await axios.post('/api/group-ledgers', data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['group-ledgers'] });
            setShowCreate(false);
            setNewName('');
        },
    });

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createMutation.mutate({ name: newName, type: newType });
    };

    if (isLoading) return <div className="p-8">Loading...</div>;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-3xl font-bold tracking-tight">Shared Ledgers</h2>
                <button
                    onClick={() => setShowCreate(!showCreate)}
                    className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background bg-primary text-primary-foreground hover:bg-primary/90 h-10 py-2 px-4"
                >
                    <Plus className="mr-2 h-4 w-4" /> New Group
                </button>
            </div>

            {showCreate && (
                <div className="p-4 border rounded-lg bg-card text-card-foreground shadow-sm mb-6">
                    <form onSubmit={handleCreate} className="flex gap-4 items-end">
                        <div className="grid gap-2">
                            <label htmlFor="name" className="text-sm font-medium leading-none">Group Name</label>
                            <input
                                id="name"
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                required
                            />
                        </div>
                        <div className="grid gap-2">
                            <label htmlFor="type" className="text-sm font-medium leading-none">Type</label>
                            <select
                                id="type"
                                value={newType}
                                onChange={(e) => setNewType(e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                                <option value="TRIP">Trip</option>
                                <option value="FLAT">Flat</option>
                                <option value="EVENT">Event</option>
                                <option value="CUSTOM">Custom</option>
                            </select>
                        </div>
                        <button type="submit" className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background bg-primary text-primary-foreground hover:bg-primary/90 h-10 py-2 px-4">
                            Create
                        </button>
                    </form>
                </div>
            )}

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {ledgers?.map((ledger) => (
                    <Link key={ledger.id} to={`/groups/${ledger.id}`} className="block">
                        <div className="rounded-xl border bg-card text-card-foreground shadow-sm hover:bg-accent/50 transition-colors p-6">
                            <div className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <h3 className="tracking-tight text-xl font-semibold">{ledger.name}</h3>
                                <Users className="h-4 w-4 text-muted-foreground" />
                            </div>
                            <div className="flex items-center pt-4">
                                <span className="text-xs text-muted-foreground bg-secondary px-2 py-1 rounded-full uppercase">{ledger.type}</span>
                                <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" />
                            </div>
                        </div>
                    </Link>
                ))}
            </div>
            {ledgers?.length === 0 && (
                <div className="text-center p-10 text-muted-foreground">
                    No shared ledgers found. Create one to get started!
                </div>
            )}
        </div>
    );
}
