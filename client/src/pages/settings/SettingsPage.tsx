import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { useChangePassword, useUpdateProfile } from '@/api/account';
import { FormError, SubmitButton } from '@/components/form-dialog';
import { PasswordField, TextField } from '@/components/form-fields';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { useAuth, useUser } from '@/context/AuthContext';
import { newPasswordField, textField } from '@/lib/validation';

export default function SettingsPage() {
    const { logout } = useAuth();
    return (
        <div className="mx-auto max-w-xl">
            <PageHeader title="Settings" />
            <div className="space-y-4">
                <Section title="Your profile"><ProfileForm /></Section>
                <Section title="Change password"><PasswordForm /></Section>
                <Button variant="outline" size="lg" className="w-full" onClick={logout}><LogOut aria-hidden /> Log out</Button>
            </div>
        </div>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <Card>
            <CardHeader><CardTitle><h2>{title}</h2></CardTitle></CardHeader>
            <CardContent>{children}</CardContent>
        </Card>
    );
}

function ProfileForm() {
    const user = useUser();
    const { updateUser } = useAuth();
    const update = useUpdateProfile();
    const { control, handleSubmit } = useForm({
        resolver: zodResolver(z.object({ name: textField('your name', 100) })),
        defaultValues: { name: user.name ?? '' },
    });

    const onSubmit = handleSubmit(({ name }) => update.mutate(name, {
        onSuccess: (updated) => {
            updateUser(updated);
            toast.success('Name updated');
        },
    }));

    return (
        <form onSubmit={onSubmit} noValidate>
            <FieldGroup>
                <TextField control={control} name="name" label="Name" autoComplete="name" />
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div><dt className="text-muted-foreground">Username</dt><dd className="wrap-anywhere">@{user.username}</dd></div>
                    <div><dt className="text-muted-foreground">Email</dt><dd className="wrap-anywhere">{user.email}</dd></div>
                </dl>
                <FormError error={update.error} />
                <SubmitButton pending={update.isPending}>Save name</SubmitButton>
            </FieldGroup>
        </form>
    );
}

const passwordSchema = z
    .object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword: newPasswordField })
    .refine((v) => v.currentPassword !== v.newPassword, { path: ['newPassword'], message: 'Choose a password you are not using now' });

function PasswordForm() {
    const user = useUser();
    const change = useChangePassword();
    const { control, handleSubmit, reset } = useForm({
        resolver: zodResolver(passwordSchema),
        defaultValues: { currentPassword: '', newPassword: '' },
    });

    const onSubmit = handleSubmit((values) => change.mutate(values, {
        onSuccess: () => {
            reset();
            toast.success('Password changed');
        },
    }));

    return (
        <form onSubmit={onSubmit} noValidate>
            <FieldGroup>
                {/* Tells password managers which account this is for. */}
                <input type="text" autoComplete="username" value={user.email} readOnly hidden />
                <PasswordField control={control} name="currentPassword" label="Current password" autoComplete="current-password" />
                <PasswordField control={control} name="newPassword" label="New password" autoComplete="new-password" description="At least 8 characters." />
                <FormError error={change.error} />
                <SubmitButton pending={change.isPending}>Change password</SubmitButton>
            </FieldGroup>
        </form>
    );
}
