import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation } from 'react-router-dom';
import { z } from 'zod';
import { useSignup } from '@/api/account';
import { FormError, SubmitButton } from '@/components/form-dialog';
import { PasswordField, TextField } from '@/components/form-fields';
import { FieldGroup } from '@/components/ui/field';
import { useAuth } from '@/context/AuthContext';
import { emailField, newPasswordField, textField } from '@/lib/validation';
import { AuthLayout } from './AuthLayout';

const schema = z.object({
    name: textField('your name', 100),
    username: z.string().trim().min(1, 'Choose a username').regex(/^[A-Za-z0-9_.-]{3,30}$/, 'Use 3 to 30 letters, numbers, dots, dashes or underscores'),
    email: emailField,
    password: newPasswordField,
});

export default function SignupPage() {
    const { login } = useAuth();
    const { state } = useLocation();
    const signUp = useSignup();
    const { control, handleSubmit } = useForm({
        resolver: zodResolver(schema),
        defaultValues: { name: '', username: '', email: '', password: '' },
    });

    const onSubmit = handleSubmit((values) => signUp.mutate(values, {
        onSuccess: ({ access_token, user }) => login(access_token, user),
    }));

    return (
        <AuthLayout
            title="Create your account"
            description="Track your money and split bills with friends."
            footer={<>Already have an account? <Link to="/login" state={state}>Sign in</Link></>}
        >
            <form onSubmit={onSubmit} noValidate>
                <FieldGroup>
                    <TextField control={control} name="name" label="Your name" autoComplete="name" />
                    <TextField control={control} name="username" label="Username" autoComplete="username" autoCapitalize="none" spellCheck={false} />
                    <TextField control={control} name="email" label="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" description="Friends use it to add you to a group." />
                    <PasswordField control={control} name="password" label="Password" autoComplete="new-password" description="At least 8 characters." />
                    <FormError error={signUp.error} saves={false} />
                    <SubmitButton pending={signUp.isPending}>Create account</SubmitButton>
                </FieldGroup>
            </form>
        </AuthLayout>
    );
}
