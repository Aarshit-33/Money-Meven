import { BrowserRouter as Router, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from 'react-error-boundary';
import { CrashScreen } from '@/components/crash-screen';
import Shell from '@/components/layout/Shell';
import { Toaster } from '@/components/ui/sonner';
import { VercelInsights } from '@/components/vercel-insights';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { lazyPage } from '@/lib/lazy-page';
import { queryClient } from '@/lib/query-client';
import DemoPage from '@/pages/auth/DemoPage';
import LoginPage from '@/pages/auth/LoginPage';
import SignupPage from '@/pages/auth/SignupPage';
import DashboardPage from '@/pages/dashboard/DashboardPage';
import NotFoundPage from '@/pages/NotFoundPage';

// Loaded when first opened, so the app starts faster on a phone.
const TransactionsPage = lazyPage(() => import('@/pages/transactions/TransactionsPage'));
const WalletsPage = lazyPage(() => import('@/pages/wallets/WalletsPage'));
const GroupLedgersPage = lazyPage(() => import('@/pages/groups/GroupLedgersPage'));
const GroupDetailsPage = lazyPage(() => import('@/pages/groups/GroupDetailsPage'));
const SettlementsPage = lazyPage(() => import('@/pages/settlements/SettlementsPage'));
const ReportsPage = lazyPage(() => import('@/pages/reports/ReportsPage'));
const SettingsPage = lazyPage(() => import('@/pages/settings/SettingsPage'));

/** Sends visitors to the login page, and back to the same screen afterwards. */
function ProtectedRoute() {
    const { user, endedBy } = useAuth();
    const { pathname } = useLocation();
    if (user) return <Outlet />;
    return <Navigate to="/login" replace state={endedBy === 'logout' ? null : { from: pathname }} />;
}

/** Sign-in and sign-up are only for people who are not logged in yet. */
function GuestRoute() {
    const { user } = useAuth();
    const from = (useLocation().state as { from?: string } | null)?.from;
    return user ? <Navigate to={from ?? '/'} replace /> : <Outlet />;
}

export default function App() {
    return (
        <ErrorBoundary FallbackComponent={CrashScreen}>
            <QueryClientProvider client={queryClient}>
                <AuthProvider>
                    <Router>
                        <Routes>
                            <Route element={<GuestRoute />}>
                                <Route path="/login" element={<LoginPage />} />
                                <Route path="/demo" element={<DemoPage />} />
                                <Route path="/signup" element={<SignupPage />} />
                            </Route>
                            <Route element={<ProtectedRoute />}>
                                <Route element={<Shell />}>
                                    <Route index element={<DashboardPage />} />
                                    <Route path="transactions" element={<TransactionsPage />} />
                                    <Route path="wallets" element={<WalletsPage />} />
                                    <Route path="groups" element={<GroupLedgersPage />} />
                                    <Route path="groups/:id" element={<GroupDetailsPage />} />
                                    <Route path="settlements" element={<SettlementsPage />} />
                                    <Route path="reports" element={<ReportsPage />} />
                                    <Route path="settings" element={<SettingsPage />} />
                                    <Route path="*" element={<NotFoundPage />} />
                                </Route>
                            </Route>
                        </Routes>
                        <VercelInsights />
                    </Router>
                    {/* Only for "it worked". Errors stay on the form until they are fixed. */}
                    <Toaster position="top-center" duration={2500} visibleToasts={1} />
                </AuthProvider>
            </QueryClientProvider>
        </ErrorBoundary>
    );
}
