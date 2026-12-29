import { useState } from 'react';
import type { ComponentType } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LogOut, Menu, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { NAV_ITEMS } from './nav-items';
import { PendingBadge } from './PendingBadge';

const [home, transactions, groups, ...more] = NAV_ITEMS;
const TAB = 'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium outline-none focus-visible:bg-muted';

function Tab({ name, href, icon: Icon }: { name: string; href: string; icon: ComponentType<{ className?: string }> }) {
    return (
        <NavLink to={href} end={href === '/'} className={({ isActive }) => cn(TAB, isActive ? 'text-primary' : 'text-muted-foreground')}>
            <Icon className="size-5" /> {name}
        </NavLink>
    );
}

/** The menu on phones: the main screens and the add button, all within reach of a thumb. */
export default function BottomNav({ onAdd }: { onAdd: () => void }) {
    const [open, setOpen] = useState(false);
    const { logout } = useAuth();
    const { pathname } = useLocation();
    const inMore = more.some(({ href }) => pathname.startsWith(href));

    return (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 flex border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
            <Tab {...home} />
            <Tab {...transactions} />
            <div className="flex flex-1 items-center justify-center">
                <Button size="icon" className="size-12 rounded-full" aria-label="Add transaction" onClick={onAdd}><Plus className="size-6" /></Button>
            </div>
            <Tab {...groups} />
            <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger className={cn(TAB, inMore ? 'text-primary' : 'text-muted-foreground')}>
                    <Menu className="size-5" aria-hidden /> More
                    <PendingBadge className="absolute top-1 left-1/2 ml-1" />
                </SheetTrigger>
                <SheetContent side="bottom" className="gap-0 rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]" aria-describedby={undefined}>
                    <SheetHeader><SheetTitle>More</SheetTitle></SheetHeader>
                    <div className="flex flex-col px-3">
                        {more.map(({ name, href, icon: Icon }) => (
                            <NavLink
                                key={href}
                                to={href}
                                onClick={() => setOpen(false)}
                                className={({ isActive }) => cn('flex min-h-12 items-center gap-3 rounded-lg px-3 text-base', isActive && 'bg-accent text-accent-foreground')}
                            >
                                <Icon className="size-5" aria-hidden /> {name}
                                {href === '/settlements' && <PendingBadge className="ml-auto" />}
                            </NavLink>
                        ))}
                        <button onClick={logout} className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-base">
                            <LogOut className="size-5" aria-hidden /> Log out
                        </button>
                    </div>
                </SheetContent>
            </Sheet>
        </nav>
    );
}
