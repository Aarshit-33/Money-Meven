import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
    return (
        <EmptyState title="Page not found" description="The link may be old or have a typo.">
            <Button asChild><Link to="/">Go to Home</Link></Button>
        </EmptyState>
    );
}
