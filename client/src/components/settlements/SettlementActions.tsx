import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useAnswerSettlement } from '@/api/settlements';
import { FormDialog } from '@/components/form-dialog';
import { SelectField } from '@/components/form-fields';
import ConfirmationDialog from '@/components/ui/ConfirmationDialog';
import { Button } from '@/components/ui/button';
import { useWalletOptions } from '@/components/wallets/use-wallet-options';
import { formatMoney, personName } from '@/lib/format';
import type { Settlement } from '@/types';

/** Approve or reject a payment that someone says they made to you. */
export function SettlementActions({ settlement }: { settlement: Settlement }) {
    const [open, setOpen] = useState<'approve' | 'reject' | null>(null);
    const answer = useAnswerSettlement();
    const payer = personName(settlement.payer.user);
    const amount = formatMoney(settlement.amount, settlement.ledger.currency);

    return (
        <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
            <Button variant="outline" onClick={() => setOpen('reject')}>Reject</Button>
            <Button onClick={() => setOpen('approve')}>Approve</Button>
            {open === 'approve' && <ApproveDialog settlement={settlement} onClose={() => setOpen(null)} />}
            {open === 'reject' && (
                <ConfirmationDialog
                    title="Reject this payment?"
                    message={`Do this if ${payer} did not pay you ${amount}. Nothing changes in any wallet, and ${payer} still owes the money.`}
                    confirmText="Reject payment"
                    successMessage="Payment rejected"
                    mutation={answer}
                    variables={{ id: settlement.id, status: 'REJECTED' as const }}
                    onClose={() => setOpen(null)}
                />
            )}
        </div>
    );
}

function ApproveDialog({ settlement, onClose }: { settlement: Settlement; onClose: () => void }) {
    const answer = useAnswerSettlement();
    const { options } = useWalletOptions(settlement.ledger.currency);
    const { control, handleSubmit, formState } = useForm({ defaultValues: { walletId: '' } });
    const payer = personName(settlement.payer.user);

    const onSubmit = handleSubmit(({ walletId }) => answer.mutate(
        { id: settlement.id, status: 'APPROVED', walletId: walletId || undefined },
        {
            onSuccess: () => {
                toast.success('Payment approved');
                onClose();
            },
        },
    ));

    return (
        <FormDialog
            title={`Did ${payer} pay you ${formatMoney(settlement.amount, settlement.ledger.currency)}?`}
            description="Approve only after you have the money. This can't be undone."
            submitLabel="Yes, approve"
            onClose={onClose}
            onSubmit={onSubmit}
            pending={answer.isPending}
            error={answer.error}
            dirty={formState.isDirty}
        >
            <SelectField
                control={control}
                name="walletId"
                label="Add it to (optional)"
                options={[{ value: '', label: "Don't use a wallet" }, ...options]}
                description="Only you can see which wallet you choose."
            />
        </FormDialog>
    );
}
