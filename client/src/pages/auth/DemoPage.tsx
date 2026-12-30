import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/lib/demo-accounts';
import { AuthLayout } from './AuthLayout';
import { DemoAccountPicker } from './DemoAccountPicker';
import { LoginForm } from './LoginForm';

export default function DemoPage() {
    const [account, setAccount] = useState(DEMO_ACCOUNTS[0]);
    return (
        <AuthLayout
            title="Try the demo"
            description="Pick a person and open their account. Everything is sample data, so feel free to change it."
            action={<Button variant="outline" asChild><Link to="/login"><ArrowLeft aria-hidden /> Main login</Link></Button>}
            footer={<>Want your own? <Link to="/signup">Create an account</Link></>}
        >
            <DemoAccountPicker selected={account} onPick={setAccount} />
            {/* The key starts the form again with the details of the person just picked. */}
            <LoginForm key={account.email} email={account.email} password={DEMO_PASSWORD} submitLabel={`Open ${account.name}'s account`} />
        </AuthLayout>
    );
}
