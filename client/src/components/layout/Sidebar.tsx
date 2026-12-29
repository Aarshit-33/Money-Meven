import { NavLink } from 'react-router-dom';
import { LogOut, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth, useUser } from '@/context/AuthContext';
import { personName } from '@/lib/format';
import { cn } from '@/lib/utils';
import { NAV_ITEMS } from './nav-items';
import { PendingBadge } from './PendingBadge';

/** The menu on wide screens. Phones use BottomNav. */
export default function Sidebar({ onAdd }: { onAdd: () => void }) {
    const { logout } = useAuth();
    const user = useUser();

    return (
        <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r bg-card lg:flex">
            <div className="flex h-16 items-center gap-2.5 px-5 text-lg font-semibold">
                <img src="/favicon.svg" alt="" className="size-7" /> Money Maven
            </div>
            <div className="px-3 pb-3">
                <Button className="w-full" onClick={onAdd}><Plus aria-hidden /> Add transaction</Button>
            </div>
            <nav aria-label="Main" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3">
                {NAV_ITEMS.map(({ name, href, icon: Icon }) => (
                    <NavLink
                        key={href}
                        to={href}
                        end={href === '/'}
                        className={({ isActive }) => cn(
                            'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
                            isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                    >
                        <Icon className="size-5" aria-hidden />
                        {name}
                        {href === '/settlements' && <PendingBadge className="ml-auto" />}
                    </NavLink>
                ))}
            </nav>
            <div className="flex items-center gap-2 border-t p-3">
                <div className="min-w-0 flex-1 px-2">
                    <p className="truncate text-sm font-medium">{personName(user)}</p>
                    <p className="truncate text-xs text-muted-foreground">@{user.username}</p>
                </div>
                <Button variant="ghost" size="icon" aria-label="Log out" title="Log out" onClick={logout}><LogOut /></Button>
            </div>
        </aside>
    );
}
