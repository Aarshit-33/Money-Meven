import { useState } from 'react';
import { useController, useForm, useWatch } from 'react-hook-form';
import type { Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';
import { useSaveTransaction } from '@/api/transactions';
import { FormDialog } from '@/components/form-dialog';
import { AmountField, DateField, SelectField, TextField } from '@/components/form-fields';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import AddWalletDialog from '@/components/wallets/AddWalletDialog';
import { useWalletOptions } from '@/components/wallets/use-wallet-options';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/lib/labels';
import { amountField, dayField, fromDay, parseAmount, toDay } from '@/lib/validation';
import type { Transaction } from '@/types';

const schema = z.object({
    type: z.enum(['EXPENSE', 'INCOME']),
    amount: amountField,
    day: dayField,
    walletId: z.string().min(1, 'Choose a wallet'),
    category: z.string(),
    description: z.string().trim().max(500, 'Use at most 500 characters'),
});
type FormValues = z.infer<typeof schema>;

function TypeToggle({ control, onChange }: { control: Control<FormValues>; onChange: () => void }) {
    const { field } = useController({ control, name: 'type' });
    return (
        <ToggleGroup
            type="single"
            variant="outline"
            aria-label="Type"
            className="grid w-full grid-cols-2"
            value={field.value}
            onValueChange={(value) => {
                if (!value) return; // Tapping the chosen one again must not clear it.
                field.onChange(value);
                onChange();
            }}
        >
            {(['EXPENSE', 'INCOME'] as const).map((type) => (
                <ToggleGroupItem key={type} value={type} className="data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">
                    {type === 'EXPENSE' ? 'Expense' : 'Income'}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}

interface AddTransactionDialogProps {
    /** The transaction to edit. Without it, a new one is added. */
    transaction?: Transaction;
    walletId?: string;
    onClose: () => void;
}

export default function AddTransactionDialog(props: AddTransactionDialogProps) {
    const { wallets, isPending, isError } = useWalletOptions();
    // The form needs the wallets to choose a default, and the list is nearly always loaded already.
    if (isPending) return null;
    if (wallets.length === 0 && !isError) return <AddWalletDialog onClose={props.onClose} />;
    return <TransactionForm {...props} />;
}

function TransactionForm({ transaction, walletId, onClose }: AddTransactionDialogProps) {
    const { wallets, options, isError } = useWalletOptions();
    const save = useSaveTransaction(transaction?.id);
    const [defaultValues] = useState<FormValues>(() => ({
        type: transaction?.type === 'INCOME' ? 'INCOME' : 'EXPENSE',
        amount: transaction ? Number(transaction.amount).toFixed(2) : '',
        day: toDay(transaction && new Date(transaction.date)),
        // With one wallet there is nothing to choose.
        walletId: transaction?.walletId ?? wallets.find((w) => w.id === walletId)?.id ?? (wallets.length === 1 ? wallets[0].id : ''),
        category: transaction?.category ?? '',
        description: transaction?.description ?? '',
    }));
    const { control, handleSubmit, setValue, formState } = useForm({ resolver: zodResolver(schema), defaultValues });
    const [type, chosenWallet] = useWatch({ control, name: ['type', 'walletId'] });

    const categories = type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    // Keep a category that was saved before, even if it isn't in the list.
    const own = transaction?.category;
    const categoryOptions = [...(own && !categories.includes(own) ? [own] : []), ...categories].map((c) => ({ value: c, label: c }));

    const onSubmit = handleSubmit(({ day, amount, ...values }) => {
        const date = transaction && day === defaultValues.day ? undefined : fromDay(day);
        save.mutate({ ...values, amount: parseAmount(amount), date }, {
            onSuccess: () => {
                toast.success(transaction ? 'Transaction updated' : values.type === 'INCOME' ? 'Income added' : 'Expense added');
                onClose();
            },
        });
    });

    return (
        <FormDialog
            title={transaction ? 'Edit transaction' : 'Add transaction'}
            submitLabel={transaction ? 'Save changes' : type === 'INCOME' ? 'Add income' : 'Add expense'}
            onClose={onClose}
            onSubmit={onSubmit}
            pending={save.isPending}
            error={save.error}
            dirty={formState.isDirty}
        >
            <TypeToggle control={control} onChange={() => setValue('category', '')} />
            <AmountField control={control} name="amount" label="Amount" autoFocus currency={wallets.find((w) => w.id === chosenWallet)?.currency} />
            <DateField control={control} name="day" label="Date" />
            <SelectField
                control={control}
                name="walletId"
                label={type === 'INCOME' ? 'Into wallet' : 'From wallet'}
                placeholder="Choose a wallet"
                options={options}
                description={isError ? "Your wallets couldn't be loaded. Close this and try again." : undefined}
            />
            <SelectField control={control} name="category" label="Category (optional)" placeholder="No category" options={categoryOptions} />
            <TextField control={control} name="description" label="Note (optional)" placeholder={type === 'INCOME' ? 'December salary' : 'Lunch with team'} autoComplete="off" />
        </FormDialog>
    );
}
