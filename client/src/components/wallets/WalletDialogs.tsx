import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';
import { useDeleteWallet, useRenameWallet } from '@/api/wallets';
import { FormDialog } from '@/components/form-dialog';
import { SelectField } from '@/components/form-fields';
import { RenameDialog } from '@/components/rename-dialog';
import ConfirmationDialog from '@/components/ui/ConfirmationDialog';
import { useWalletOptions } from '@/components/wallets/use-wallet-options';
import { formatMoney } from '@/lib/format';
import type { Removal, Wallet } from '@/types';

interface WalletDialogProps {
    wallet: Wallet;
    onClose: () => void;
}

const resultMessage = ({ result }: Removal) => (result === 'DELETED' ? 'Wallet deleted' : 'Wallet archived');

export function RenameWalletDialog({ wallet, onClose }: WalletDialogProps) {
    return <RenameDialog title="Rename wallet" name={wallet.name} mutation={useRenameWallet(wallet.id)} onClose={onClose} />;
}

export function DeleteWalletDialog({ wallet, onClose }: WalletDialogProps) {
    const remove = useDeleteWallet(wallet.id);
    if (Number(wallet.balance) !== 0) return <MoveBalanceDialog wallet={wallet} onClose={onClose} />;
    return (
        <ConfirmationDialog
            title={`Delete ${wallet.name}?`}
            message="If it has past entries, they stay in your lists and reports, and you can restore the wallet at any time. If you never used it, it is deleted for good."
            confirmText="Delete wallet"
            successMessage={resultMessage}
            mutation={remove}
            variables={undefined}
            onClose={onClose}
        />
    );
}

const schema = z.object({ moveTo: z.string().min(1, 'Choose a wallet') });

/** A wallet with money in it can't simply disappear, so its balance goes to another one first. */
function MoveBalanceDialog({ wallet, onClose }: WalletDialogProps) {
    const remove = useDeleteWallet(wallet.id);
    const all = useWalletOptions(wallet.currency).options;
    const options = all.filter((option) => option.value !== wallet.id);
    const { control, handleSubmit, formState } = useForm({ resolver: zodResolver(schema), defaultValues: { moveTo: '' } });
    const isDebt = Number(wallet.balance) < 0;
    const amount = formatMoney(Math.abs(Number(wallet.balance)), wallet.currency);

    const onSubmit = handleSubmit(({ moveTo }) => remove.mutate(moveTo, {
        onSuccess: (removal) => {
            toast.success(resultMessage(removal));
            onClose();
        },
    }));

    return (
        <FormDialog
            title={`Delete ${wallet.name}?`}
            description={`${isDebt ? `This wallet is ${amount} below zero. Choose a wallet to pay that from.` : `This wallet still has ${amount}. Choose where to move it.`} Past entries stay in your lists and reports. You can restore this wallet later, but it starts again at zero.`}
            submitLabel={isDebt ? 'Pay and delete wallet' : 'Move money and delete wallet'}
            onClose={onClose}
            onSubmit={onSubmit}
            pending={remove.isPending}
            error={remove.error}
            dirty={formState.isDirty}
        >
            <SelectField
                control={control}
                name="moveTo"
                label={isDebt ? `Pay ${amount} from` : `Move ${amount} to`}
                placeholder="Choose a wallet"
                options={options}
                description={options.length === 0 ? `You have no other wallet in ${wallet.currency}. Add one first, or record a transaction that brings this one to zero.` : undefined}
            />
        </FormDialog>
    );
}
