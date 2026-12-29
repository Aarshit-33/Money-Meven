import { TriangleAlert } from 'lucide-react';
import { EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';

export function CrashScreen() {
    return (
        <div role="alert" className="mx-auto max-w-lg py-10">
            <EmptyState icon={TriangleAlert} title="This screen stopped working" description="Your data is safe. Reload the page to continue.">
                <Button onClick={() => window.location.reload()}>Reload</Button>
            </EmptyState>
        </div>
    );
}
