import { useState } from 'react';
import { HandCoins, Plus } from 'lucide-react';
import { usePendingSettlements, useSettlements } from '@/api/settlements';
import { LoadMore } from '@/components/load-more';
import { PageHeader, SectionTitle } from '@/components/page-header';
import RecordPaymentDialog from '@/components/settlements/RecordPaymentDialog';
import { SettlementActions } from '@/components/settlements/SettlementActions';
import { SettlementRow } from '@/components/settlements/SettlementRow';
import { EmptyState, QueryView } from '@/components/states';
import { Button } from '@/components/ui/button';
import { useUser } from '@/context/AuthContext';
import type { Settlement } from '@/types';

const LIST = 'divide-y rounded-xl bg-card ring-1 ring-border';

export default function SettlementsPage() {
    const user = useUser();
    const [recording, setRecording] = useState(false);
    const all = useSettlements();
    const waitsForMe = (s: Settlement) => s.status === 'PENDING' && s.payee.user.id === user.id;
    const toAnswer = usePendingSettlements().data?.filter(waitsForMe) ?? [];

    return (
        <>
            <PageHeader title="Settlements" description="Payments between you and your group members.">
                <Button onClick={() => setRecording(true)}><Plus aria-hidden /> Record a payment</Button>
            </PageHeader>
            <div className="space-y-7">
                {toAnswer.length > 0 && (
                    <section>
                        <SectionTitle>Did you get this money?</SectionTitle>
                        <ul className={LIST}>
                            {toAnswer.map((s) => <SettlementRow key={s.id} settlement={s} showGroup><SettlementActions settlement={s} /></SettlementRow>)}
                        </ul>
                    </section>
                )}
                <section>
                    <QueryView query={all} data={all.items}>
                        {(items) => items.length === 0 ? (
                            <EmptyState icon={HandCoins} title="No payments yet" description="When you pay a friend back, record it here. They approve it, and the debt is gone." />
                        ) : (
                            <>
                                {!items.every(waitsForMe) && <SectionTitle>Other payments</SectionTitle>}
                                <ul className={LIST}>{items.filter((s) => !waitsForMe(s)).map((s) => <SettlementRow key={s.id} settlement={s} showGroup />)}</ul>
                                <LoadMore list={all} />
                            </>
                        )}
                    </QueryView>
                </section>
            </div>
            {recording && <RecordPaymentDialog onClose={() => setRecording(false)} />}
        </>
    );
}
