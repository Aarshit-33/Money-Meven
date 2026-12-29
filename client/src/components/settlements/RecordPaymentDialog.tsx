import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';
import { useGroup, useGroups } from '@/api/groups';
import { useRecordPayment } from '@/api/settlements';
import { FormDialog } from '@/components/form-dialog';
import { AmountField, SelectField } from '@/components/form-fields';
import { useWalletOptions } from '@/components/wallets/use-wallet-options';
import { useUser } from '@/context/AuthContext';
import { personName } from '@/lib/format';
import { amountField, parseAmount } from '@/lib/validation';

const schema = z.object({
    groupId: z.string().min(1, 'Choose a group'),
    payeeId: z.string().min(1, 'Choose who you paid'),
    amount: amountField,
    walletId: z.string(),
});

interface RecordPaymentDialogProps {
    groupId?: string;
    payeeId?: string;
    amount?: number;
    onClose: () => void;
}

export default function RecordPaymentDialog({ groupId = '', payeeId = '', amount, onClose }: RecordPaymentDialogProps) {
    const user = useUser();
    const record = useRecordPayment();
    const { control, handleSubmit, setValue, formState } = useForm({
        resolver: zodResolver(schema),
        defaultValues: { groupId, payeeId, amount: amount?.toFixed(2) ?? '', walletId: '' },
    });
    const chosenGroup = useWatch({ control, name: 'groupId' });
    const groups = useGroups();
    const group = useGroup(chosenGroup);
    const { options: walletOptions } = useWalletOptions(group.data?.currency);
    const others = group.data?.members.filter((m) => m.userId !== user.id) ?? [];
    const loadFailed = groups.isError || group.isError;

    const onSubmit = handleSubmit((values) => record.mutate(
        { ledgerId: values.groupId, payeeId: values.payeeId, amount: parseAmount(values.amount), walletId: values.walletId || undefined },
        {
            onSuccess: () => {
                toast.success('Payment sent for approval');
                onClose();
            },
        },
    ));

    return (
        <FormDialog
            title="Record a payment"
            description="Pay the person as usual, then record it here. It counts once they approve it."
            submitLabel="Send for approval"
            onClose={onClose}
            onSubmit={onSubmit}
            pending={record.isPending}
            error={record.error ?? (loadFailed ? groups.error ?? group.error : null)}
            dirty={formState.isDirty}
        >
            {!groupId && (
                <SelectField
                    control={control}
                    name="groupId"
                    label="Group"
                    placeholder={groups.isPending ? 'Loading…' : 'Choose a group'}
                    options={groups.data?.filter((g) => g.status === 'ACTIVE').map((g) => ({ value: g.id, label: g.name })) ?? []}
                    onInput={() => {
                        setValue('payeeId', '');
                        setValue('walletId', '');
                    }}
                />
            )}
            <SelectField
                control={control}
                name="payeeId"
                label="Who did you pay?"
                placeholder={chosenGroup && group.isPending ? 'Loading…' : 'Choose a person'}
                options={others.map((m) => ({ value: m.id, label: personName(m.user) }))}
                description={group.data && others.length === 0 ? 'You are the only member of this group.' : undefined}
            />
            <AmountField control={control} name="amount" label="Amount" currency={group.data?.currency} />
            <SelectField
                control={control}
                name="walletId"
                label="Paid from (optional)"
                options={[{ value: '', label: "Don't use a wallet" }, ...walletOptions]}
                description="The money leaves this wallet when they approve. Only you can see your choice."
            />
        </FormDialog>
    );
}
