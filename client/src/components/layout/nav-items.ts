import { HandCoins, House, PieChart, Receipt, Settings, Users, Wallet } from 'lucide-react';

export const NAV_ITEMS = [
    { name: 'Home', href: '/', icon: House },
    { name: 'Transactions', href: '/transactions', icon: Receipt },
    { name: 'Groups', href: '/groups', icon: Users },
    { name: 'Settlements', href: '/settlements', icon: HandCoins },
    { name: 'Wallets', href: '/wallets', icon: Wallet },
    { name: 'Reports', href: '/reports', icon: PieChart },
    { name: 'Settings', href: '/settings', icon: Settings },
];
