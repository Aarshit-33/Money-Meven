import { Link, useLocation } from 'react-router-dom';
import { cn } from '../../lib/utils';
import {
    LayoutDashboard,
    Wallet,
    Receipt,
    Users,
    Settings,
    PieChart,
    HandCoins
} from 'lucide-react';

const navItems = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Transactions', href: '/transactions', icon: Receipt },
    { name: 'Wallets', href: '/wallets', icon: Wallet },
    { name: 'Groups', href: '/groups', icon: Users },
    { name: 'Settlements', href: '/settlements', icon: HandCoins }, // Changed icon to HandCoins
    { name: 'Reports', href: '/reports', icon: PieChart },
    { name: 'Settings', href: '/settings', icon: Settings },
];

export default function Sidebar() {
    const location = useLocation();

    return (
        <div className="hidden md:flex w-64 flex-col fixed inset-y-0 z-50 bg-card border-r border-border">
            <div className="flex h-16 items-center px-6 border-b border-border">
                <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">
                    Money Maven
                </h1>
            </div>
            <div className="flex-1 flex flex-col gap-1 p-4">
                {navItems.map((item) => {
                    const isActive = location.pathname === item.href; // Simple exact match for now, maybe improve later
                    return (
                        <Link
                            key={item.name}
                            to={item.href}
                            className={cn(
                                "flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors",
                                isActive
                                    ? "bg-primary/10 text-primary"
                                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                            )}
                        >
                            <item.icon className="h-5 w-5" />
                            {item.name}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
