import { useState } from 'react';
import { useController, useForm, useWatch } from 'react-hook-form';
import type { Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';
import { useSaveBill } from '@/api/groups';
import type { BillInput } from '@/api/groups';
import { FormDialog } from '@/components/form-dialog';
import { AmountField, DateField, SelectField, TextField } from '@/components/form-fields';
import { FieldError, FieldLegend, FieldSet } from '@/components/ui/field';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useWalletOptions } from '@/components/wallets/use-wallet-options';
import { useUser } from '@/context/AuthContext';
import { formatMoney, personName, sumMoney } from '@/lib/format';
import { EXPENSE_CATEGORIES } from '@/lib/labels';
import { amountField, dayField, fromDay, parseAmount, textField, toDay } from '@/lib/validation';
import type { Bill, Group } from '@/types';

/** An empty share means this person owes nothing. */
const shareAmount = (text: string) => (text.trim() === '' ? 0 : parseAmount(text));

const schema = z
    .object({
        description: textField('what it was for', 500),
        amount: amountField,
        day: dayField,
        category: z.string(),
        payerId: z.string(),
        walletId: z.string(),
        split: z.enum(['EQUAL', 'CUSTOM']),
        shares: z.array(z.string()),
    })
    .superRefine(({ split, shares, amount }, ctx) => {
        if (split === 'EQUAL') return;
        shares.forEach((share, i) => {
            if (Number.isNaN(shareAmount(share))) ctx.addIssue({ code: 'custom', path: ['shares', i], message: 'Enter an amount, or leave it empty' });
        });
        const sum = sumMoney(shares.map(shareAmount));
        if (!Number.isNaN(sum) && sum !== parseAmount(amount)) {
            ctx.addIssue({ code: 'custom', path: ['split'], message: 'The shares must add up to the total' });
        }
    });
type FormValues = z.infer<typeof schema>;

const KEEP = 'keep';

function isEqualSplit(bill: Bill, group: Group): boolean {
    const shares = bill.splits.map((s) => Math.round(Number(s.amountOwed) * 100));
    return shares.length === group.members.length && Math.max(...shares) - Math.min(...shares) <= 1;
}

/** Someone in this bill has left. They were settled up, so its money must stay as it is. */
function isMoneyFixed(bill: Bill, group: Group): boolean {
    const isGone = (memberId: string) => !group.members.some((m) => m.id === memberId);
    return isGone(bill.payerId) || bill.splits.some((s) => Number(s.amountOwed) !== 0 && isGone(s.memberId));
}

interface BillDialogProps {
    group: Group;
    /** The bill to edit. Without it, a new one is added. */
    bill?: Bill;
    onClose: () => void;
}

export default function BillDialog({ group, bill, onClose }: BillDialogProps) {
    const user = useUser();
    const save = useSaveBill(group.id, bill?.id);
    const { options: walletOptions } = useWalletOptions(group.currency);
    const nameOf = (member: Group['members'][number]) => (member.userId === user.id ? 'You' : personName(member.user));

    const moneyFixed = !!bill && isMoneyFixed(bill, group);

    const [defaultValues] = useState<FormValues>(() => ({
        description: bill?.description ?? '',
        amount: bill ? Number(bill.amount).toFixed(2) : '',
        day: toDay(bill && new Date(bill.date)),
        category: bill?.category ?? '',
        payerId: group.members.find((m) => m.id === bill?.payerId)?.userId ?? user.id,
        walletId: bill ? KEEP : '',
        split: bill && !moneyFixed && !isEqualSplit(bill, group) ? 'CUSTOM' : 'EQUAL',
        shares: group.members.map((m) => bill?.splits.find((s) => s.memberId === m.id)?.amountOwed ?? '').map((s) => (Number(s) ? Number(s).toFixed(2) : '')),
    }));
    const { control, handleSubmit, formState } = useForm({ resolver: zodResolver(schema), defaultValues });
    const [payerId, split] = useWatch({ control, name: ['payerId', 'split'] });

    const addMoney = (input: BillInput, values: FormValues, amount: number) => {
        input.payerId = values.payerId;
        if (values.split === 'CUSTOM') {
            input.amount = amount;
            input.splits = group.members.map((m, i) => ({ userId: m.userId, amount: shareAmount(values.shares[i]) }));
        } else if (!bill || amount !== Number(bill.amount) || defaultValues.split !== 'EQUAL') {
            // Sent only when it changed, because the server then shares the bill out again.
            input.amount = amount;
        }
        if (values.payerId === user.id && values.walletId !== KEEP && (values.walletId || bill)) {
            input.walletId = values.walletId || null;
        }
    };

    const onSubmit = handleSubmit((values) => {
        const amount = parseAmount(values.amount);
        const input: BillInput = { description: values.description, category: values.category };
        if (!bill || values.day !== defaultValues.day) input.date = fromDay(values.day);
        if (!moneyFixed) addMoney(input, values, amount);
        save.mutate(input, {
            onSuccess: () => {
                toast.success(bill ? 'Bill updated' : 'Bill added');
                onClose();
            },
        });
    });

    const own = bill?.category;
    const categories = [...(own && !EXPENSE_CATEGORIES.includes(own) ? [own] : []), ...EXPENSE_CATEGORIES];

    return (
        <FormDialog
            title={bill ? 'Edit bill' : 'Add a bill'}
            submitLabel={bill ? 'Save changes' : 'Add bill'}
            onClose={onClose}
            onSubmit={onSubmit}
            pending={save.isPending}
            error={save.error}
            dirty={formState.isDirty}
        >
            <TextField control={control} name="description" label="What was it for?" placeholder="Dinner, hotel, taxi" autoComplete="off" autoFocus={!bill} />
            {moneyFixed ? (
                <p className="text-sm text-muted-foreground">Someone in this bill has left the group, so the amount, the payer and the shares can't change. Add them to the group again to change those.</p>
            ) : <AmountField control={control} name="amount" label="Total amount" currency={group.currency} />}
            <DateField control={control} name="day" label="Date" />
            {!moneyFixed && <SelectField control={control} name="payerId" label="Who paid?" options={group.members.map((m) => ({ value: m.userId, label: nameOf(m) }))} />}
            {!moneyFixed && payerId === user.id && (
                <SelectField
                    control={control}
                    name="walletId"
                    label="Paid from (optional)"
                    options={[...(bill ? [{ value: KEEP, label: 'Keep as it is' }] : []), { value: '', label: "Don't use a wallet" }, ...walletOptions]}
                    description="Only you can see which wallet you choose."
                />
            )}
            <SelectField control={control} name="category" label="Category (optional)" placeholder="No category" options={categories.map((c) => ({ value: c, label: c }))} />
            {!moneyFixed && <FieldSet>
                <FieldLegend variant="label">How to split it</FieldLegend>
                <SplitToggle control={control} />
                {split === 'CUSTOM' && (
                    <>
                        {group.members.map((m, i) => (
                            <AmountField key={m.id} control={control} name={`shares.${i}`} label={`${nameOf(m)}${m.userId === user.id ? 'r share' : ''}`} currency={group.currency} />
                        ))}
                        <LeftToSplit control={control} currency={group.currency} />
                    </>
                )}
            </FieldSet>}
        </FormDialog>
    );
}

function SplitToggle({ control }: { control: Control<FormValues> }) {
    const { field } = useController({ control, name: 'split' });
    return (
        <ToggleGroup type="single" variant="outline" aria-label="How to split it" className="grid w-full grid-cols-2" value={field.value} onValueChange={(value) => value && field.onChange(value)}>
            <ToggleGroupItem value="EQUAL" className="data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">Equally</ToggleGroupItem>
            <ToggleGroupItem value="CUSTOM" className="data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">By amount</ToggleGroupItem>
        </ToggleGroup>
    );
}

/** Does the arithmetic while the shares are typed. */
function LeftToSplit({ control, currency }: { control: Control<FormValues>; currency: string }) {
    const { fieldState } = useController({ control, name: 'split' });
    const [amount, shares] = useWatch({ control, name: ['amount', 'shares'] });
    const left = sumMoney([parseAmount(amount), ...shares.map((s) => -shareAmount(s))]);
    if (Number.isNaN(left)) return null;
    const text = left === 0 ? 'The shares match the total.' : left > 0 ? `${formatMoney(left, currency)} left to share out` : `${formatMoney(-left, currency)} too much`;
    return fieldState.error && left !== 0 ? <FieldError>{text}</FieldError> : <p aria-live="polite" className="text-sm text-muted-foreground">{text}</p>;
}
