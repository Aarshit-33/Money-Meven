import { useAuth } from '../../context/AuthContext';
import { LogOut, User as UserIcon } from 'lucide-react';

export default function TopBar() {
    const { user, logout } = useAuth();

    return (
        <header className="h-16 border-b border-border bg-card flex items-center justify-between px-6 sticky top-0 z-40">
            <div className="flex items-center gap-4 md:hidden">
                {/* Mobile Menu Trigger could go here */}
                <span className="font-bold text-lg">Money Maven</span>
            </div>

            <div className="flex-1 flex justify-end items-center gap-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center">
                        <UserIcon className="h-4 w-4" />
                    </div>
                    <span className="hidden sm:inline-block">{user?.email}</span>
                </div>
                <button
                    onClick={logout}
                    className="p-2 text-muted-foreground hover:text-destructive transition-colors rounded-full hover:bg-secondary"
                    title="Logout"
                >
                    <LogOut className="h-5 w-5" />
                </button>
            </div>
        </header>
    );
}
