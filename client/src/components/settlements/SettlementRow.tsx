import type { ReactNode } from 'react';
import { PersonAvatar } from '@/components/person-avatar';
import { Badge } from '@/components/ui/badge';
import { useUser } from '@/context/AuthContext';
import { formatDay, formatMoney, personName } from '@/lib/format';
import type { Settlement } from '@/types';

export function SettlementRow({ settlement: s, showGroup, children }: { settlement: Settlement; showGroup?: boolean; children?: ReactNode }) {
    const user = useUser();
    const iPaid = s.payer.user.id === user.id;
    const iReceived = s.payee.user.id === user.id;
    const payer = iPaid ? 'You' : personName(s.payer.user);
    const payee = iReceived ? 'you' : personName(s.payee.user);

    return (
        <li className="flex min-h-16 flex-wrap items-center gap-3 px-4 py-3">
            <PersonAvatar person={iPaid ? s.payee.user : s.payer.user} />
            <div className="min-w-0 flex-1">
                <p className="font-medium wrap-anywhere">{payer} paid {payee}</p>
                <p className="text-sm text-muted-foreground wrap-anywhere">{showGroup && `${s.ledger.name} · `}{formatDay(s.createdAt)}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
                <p className="font-medium tabular-nums">{formatMoney(s.amount, s.ledger.currency)}</p>
                {s.status === 'PENDING' && <Badge variant="outline">Waiting for {iReceived ? 'you' : personName(s.payee.user).split(' ')[0]}</Badge>}
                {s.status === 'APPROVED' && <Badge className="bg-income/10 text-income">Approved</Badge>}
                {s.status === 'REJECTED' && <Badge variant="destructive">Rejected</Badge>}
            </div>
            {children}
        </li>
    );
}
