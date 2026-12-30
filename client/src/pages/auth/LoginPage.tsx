import { Link, useLocation } from 'react-router-dom';
import { Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AuthLayout } from './AuthLayout';
import { LoginForm } from './LoginForm';

export default function LoginPage() {
    const { state } = useLocation();
    return (
        <AuthLayout
            title="Welcome back"
            description="Sign in to Money Maven."
            footer={<>New here? <Link to="/signup" state={state}>Create an account</Link></>}
        >
            <LoginForm />
            <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                Just looking around?
            </div>
            <Button variant="outline" size="lg" className="w-full" asChild>
                <Link to="/demo"><Users aria-hidden /> Try the demo</Link>
            </Button>
        </AuthLayout>
    );
}
