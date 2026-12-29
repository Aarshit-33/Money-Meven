import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAddMember, useCreateGroup } from '@/api/groups';
import { FormDialog } from '@/components/form-dialog';
import { SelectField, TextField } from '@/components/form-fields';
import { GROUP_TYPES } from '@/lib/labels';
import { emailField, textField } from '@/lib/validation';

const groupSchema = z.object({
    name: textField('a name', 100),
    type: z.enum(['FLAT', 'TRIP', 'EVENT', 'CUSTOM']),
});

const newGroup: z.infer<typeof groupSchema> = { name: '', type: 'TRIP' };
const TYPE_OPTIONS = Object.entries(GROUP_TYPES).map(([value, label]) => ({ value, label }));

export function CreateGroupDialog({ onClose }: { onClose: () => void }) {
    const navigate = useNavigate();
    const create = useCreateGroup();
    const { control, handleSubmit, formState } = useForm({ resolver: zodResolver(groupSchema), defaultValues: newGroup });

    const onSubmit = handleSubmit((values) => create.mutate(values, {
        onSuccess: (group) => {
            toast.success('Group created');
            navigate(`/groups/${group.id}`);
        },
    }));

    return (
        <FormDialog
            title="Create a group"
            description="Next, you can add people and bills."
            submitLabel="Create group"
            onClose={onClose}
            onSubmit={onSubmit}
            pending={create.isPending}
            error={create.error}
            dirty={formState.isDirty}
        >
            <TextField control={control} name="name" label="Name" placeholder="Goa trip" autoComplete="off" />
            <SelectField control={control} name="type" label="Type" options={TYPE_OPTIONS} />
        </FormDialog>
    );
}

export function AddMemberDialog({ groupId, onClose }: { groupId: string; onClose: () => void }) {
    const add = useAddMember(groupId);
    const { control, handleSubmit, formState } = useForm({ resolver: zodResolver(z.object({ email: emailField })), defaultValues: { email: '' } });

    const onSubmit = handleSubmit(({ email }) => add.mutate(email, {
        onSuccess: () => {
            toast.success('Member added');
            onClose();
        },
    }));

    return (
        <FormDialog
            title="Add a member"
            description="They need a Money Maven account first. Bills you already added stay as they are."
            submitLabel="Add member"
            onClose={onClose}
            onSubmit={onSubmit}
            pending={add.isPending}
            error={add.error}
            dirty={formState.isDirty}
        >
            <TextField control={control} name="email" label="Their email" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" placeholder="friend@example.com" />
        </FormDialog>
    );
}
