import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Clock } from 'lucide-react';
import { z } from 'zod';
import { useLogin } from '@/api/account';
import { FormError, SubmitButton } from '@/components/form-dialog';
import { PasswordField, TextField } from '@/components/form-fields';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FieldGroup } from '@/components/ui/field';
import { useAuth } from '@/context/AuthContext';
import { emailField } from '@/lib/validation';

const schema = z.object({ email: emailField, password: z.string().min(1, 'Enter your password') });

export function LoginForm({ email = '', password = '', submitLabel = 'Sign in' }: { email?: string; password?: string; submitLabel?: string }) {
    const { login, endedBy } = useAuth();
    const signIn = useLogin();
    const { control, handleSubmit } = useForm({ resolver: zodResolver(schema), defaultValues: { email, password } });

    const onSubmit = handleSubmit((values) => signIn.mutate(values, {
        onSuccess: ({ access_token, user }) => login(access_token, user),
    }));

    return (
        <form onSubmit={onSubmit} noValidate>
            <FieldGroup>
                {endedBy === 'expired' && !signIn.error && (
                    <Alert>
                        <Clock />
                        <AlertDescription>Your session has ended to keep your account safe. Sign in to continue where you were.</AlertDescription>
                    </Alert>
                )}
                <TextField control={control} name="email" label="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" />
                <PasswordField control={control} name="password" label="Password" autoComplete="current-password" />
                <FormError error={signIn.error} saves={false} />
                <SubmitButton pending={signIn.isPending}>{submitLabel}</SubmitButton>
            </FieldGroup>
        </form>
    );
}
