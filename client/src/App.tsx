import { lazy } from 'react';
import { BrowserRouter as Router, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from 'react-error-boundary';
import { CrashScreen } from '@/components/crash-screen';
import Shell from '@/components/layout/Shell';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { queryClient } from '@/lib/query-client';
import LoginPage from '@/pages/auth/LoginPage';
import SignupPage from '@/pages/auth/SignupPage';
import DashboardPage from '@/pages/dashboard/DashboardPage';
import NotFoundPage from '@/pages/NotFoundPage';

// Loaded when first opened, so the app starts faster on a phone.
const TransactionsPage = lazy(() => import('@/pages/transactions/TransactionsPage'));
const WalletsPage = lazy(() => import('@/pages/wallets/WalletsPage'));
const GroupLedgersPage = lazy(() => import('@/pages/groups/GroupLedgersPage'));
const GroupDetailsPage = lazy(() => import('@/pages/groups/GroupDetailsPage'));
const SettlementsPage = lazy(() => import('@/pages/settlements/SettlementsPage'));
const ReportsPage = lazy(() => import('@/pages/reports/ReportsPage'));
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'));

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
                    </Router>
                    {/* Only for "it worked". Errors stay on the form until they are fixed. */}
                    <Toaster position="top-center" duration={2500} visibleToasts={1} />
                </AuthProvider>
            </QueryClientProvider>
        </ErrorBoundary>
    );
}
