import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from 'react-error-boundary';
import { WifiOff } from 'lucide-react';
import { CrashScreen } from '@/components/crash-screen';
import { ListSkeleton } from '@/components/states';
import AddTransactionDialog from '@/components/transactions/AddTransactionDialog';
import { useOnline } from '@/hooks/use-online';
import BottomNav from './BottomNav';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

export default function Shell() {
    const [adding, setAdding] = useState(false);
    const online = useOnline();
    const { pathname } = useLocation();

    useEffect(() => {
        // The braces matter: newer browsers return a promise here, and React would treat it as a clean-up function.
        window.scrollTo(0, 0);
    }, [pathname]);

    return (
        <div className="min-h-dvh lg:pl-60">
            <a href="#main" className="sr-only z-50 rounded-lg bg-card p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
            <Sidebar onAdd={() => setAdding(true)} />
            <TopBar />
            {!online && (
                <p role="status" className="sticky top-0 z-10 flex items-center justify-center gap-2 bg-foreground px-4 py-2 text-sm text-background">
                    <WifiOff className="size-4" aria-hidden /> You're offline. New changes can't be saved.
                </p>
            )}
            {/* The bottom padding keeps the last row clear of the menu on phones. */}
            <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 pt-5 pb-28 outline-none sm:px-6 lg:pt-8 lg:pb-12">
                {/* If one screen crashes, the menu still works. */}
                <ErrorBoundary FallbackComponent={CrashScreen} resetKeys={[pathname]}>
                    <Suspense fallback={<ListSkeleton />}>
                        <Outlet />
                    </Suspense>
                </ErrorBoundary>
            </main>
            <BottomNav onAdd={() => setAdding(true)} />
            {adding && <AddTransactionDialog onClose={() => setAdding(false)} />}
        </div>
    );
}
