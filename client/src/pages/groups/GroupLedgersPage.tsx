import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, House, PartyPopper, Plane, Plus, Users } from 'lucide-react';
import { useGroups } from '@/api/groups';
import { CreateGroupDialog } from '@/components/groups/GroupDialogs';
import { PageHeader, SectionTitle } from '@/components/page-header';
import { EmptyState, QueryView } from '@/components/states';
import { Button } from '@/components/ui/button';
import { GROUP_TYPES } from '@/lib/labels';
import type { GroupSummary } from '@/types';

const ICONS = { FLAT: House, TRIP: Plane, EVENT: PartyPopper, CUSTOM: Users };

export default function GroupLedgersPage() {
    const groups = useGroups();
    const [creating, setCreating] = useState(false);
    const active = groups.data?.filter((g) => g.status === 'ACTIVE') ?? [];
    const archived = groups.data?.filter((g) => g.status === 'ARCHIVED') ?? [];

    return (
        <>
            <PageHeader title="Groups" description="Split bills with friends, flatmates or a travel group.">
                <Button onClick={() => setCreating(true)}><Plus aria-hidden /> Create group</Button>
            </PageHeader>
            <QueryView query={groups} data={groups.data}>
                {() => (
                    <div className="space-y-7">
                        {active.length > 0 ? <GroupList groups={active} /> : (
                            <EmptyState icon={Users} title={archived.length ? 'No groups in use' : 'No groups yet'} description="Create one for a trip or your flat, add people, and see who owes whom." />
                        )}
                        {archived.length > 0 && <section><SectionTitle>Archived</SectionTitle><GroupList groups={archived} /></section>}
                    </div>
                )}
            </QueryView>
            {creating && <CreateGroupDialog onClose={() => setCreating(false)} />}
        </>
    );
}

function GroupList({ groups }: { groups: GroupSummary[] }) {
    return (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map(({ id, name, type }) => {
                const Icon = ICONS[type];
                return (
                    <li key={id}>
                        <Link to={`/groups/${id}`} className="flex min-h-20 items-center gap-3 rounded-xl bg-card p-4 ring-1 ring-border outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"><Icon className="size-5" aria-hidden /></span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">{name}</span>
                                <span className="block text-sm text-muted-foreground">{GROUP_TYPES[type]}</span>
                            </span>
                            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}
