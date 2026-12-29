import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { UseMutationResult } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { FormDialog } from '@/components/form-dialog';
import { TextField } from '@/components/form-fields';
import { textField } from '@/lib/validation';

const schema = z.object({ name: textField('a name', 100) });

interface RenameDialogProps {
    title: string;
    name: string;
    mutation: UseMutationResult<unknown, Error, string>;
    onClose: () => void;
}

export function RenameDialog({ title, name, mutation, onClose }: RenameDialogProps) {
    const { control, handleSubmit, formState } = useForm({ resolver: zodResolver(schema), defaultValues: { name } });
    const onSubmit = handleSubmit((values) => mutation.mutate(values.name, {
        onSuccess: () => {
            toast.success('Name changed');
            onClose();
        },
    }));

    return (
        <FormDialog title={title} submitLabel="Save name" onClose={onClose} onSubmit={onSubmit} pending={mutation.isPending} error={mutation.error} dirty={formState.isDirty}>
            <TextField control={control} name="name" label="Name" autoComplete="off" autoFocus />
        </FormDialog>
    );
}
