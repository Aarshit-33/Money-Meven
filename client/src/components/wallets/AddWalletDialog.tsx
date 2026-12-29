import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';
import { useCreateWallet } from '@/api/wallets';
import { FormDialog } from '@/components/form-dialog';
import { SelectField, TextField } from '@/components/form-fields';
import { WALLET_TYPES } from '@/lib/labels';
import { textField } from '@/lib/validation';

const schema = z.object({
    name: textField('a name', 100),
    type: z.enum(['CASH', 'BANK', 'UPI', 'CREDIT_CARD']),
});

const newWallet: z.infer<typeof schema> = { name: '', type: 'BANK' };
const TYPE_OPTIONS = Object.entries(WALLET_TYPES).map(([value, label]) => ({ value, label }));

export default function AddWalletDialog({ onClose }: { onClose: () => void }) {
    const { control, handleSubmit, formState } = useForm({ resolver: zodResolver(schema), defaultValues: newWallet });
    const create = useCreateWallet();

    const onSubmit = handleSubmit((wallet) => create.mutate(wallet, {
        onSuccess: () => {
            toast.success('Wallet added');
            onClose();
        },
    }));

    return (
        <FormDialog
            title="Add a wallet"
            description="Anything that holds your money. It starts at ₹0. Add an income to set what's in it now."
            submitLabel="Add wallet"
            onClose={onClose}
            onSubmit={onSubmit}
            pending={create.isPending}
            error={create.error}
            dirty={formState.isDirty}
        >
            <TextField control={control} name="name" label="Name" placeholder="HDFC savings" autoComplete="off" />
            <SelectField control={control} name="type" label="Type" options={TYPE_OPTIONS} />
        </FormDialog>
    );
}
