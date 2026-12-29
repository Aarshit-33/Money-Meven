import type { ReactNode } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface RowMenuProps {
    label: string;
    actions: { name: string; icon: ReactNode; onSelect: () => void; destructive?: boolean }[];
}

/** Edit and delete for one row. Always visible, because phones have no hover. */
export function RowMenu({ label, actions }: RowMenuProps) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={label} className="text-muted-foreground"><EllipsisVertical /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-36">
                {actions.map(({ name, icon, onSelect, destructive }) => (
                    <DropdownMenuItem key={name} onSelect={onSelect} variant={destructive ? 'destructive' : 'default'} className="min-h-11 pointer-fine:min-h-9">
                        {icon} {name}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
