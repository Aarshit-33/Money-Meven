import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { initials } from '@/lib/format';
import type { Person } from '@/types';

export function PersonAvatar({ person }: { person: Person }) {
    return (
        <Avatar aria-hidden className="size-10">
            <AvatarFallback className="bg-accent text-sm font-medium text-accent-foreground">{initials(person)}</AvatarFallback>
        </Avatar>
    );
}
