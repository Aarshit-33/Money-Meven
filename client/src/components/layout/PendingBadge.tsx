import { usePendingSettlements } from '@/api/settlements';
import { useUser } from '@/context/AuthContext';

/** How many payments wait for this user's answer. */
export function PendingBadge({ className = '' }: { className?: string }) {
    const user = useUser();
    const count = usePendingSettlements().data?.filter((s) => s.payee.user.id === user.id).length ?? 0;
    if (count === 0) return null;
    return (
        <span className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-semibold text-white ${className}`}>
            {count}
            <span className="sr-only"> waiting for your answer</span>
        </span>
    );
}
