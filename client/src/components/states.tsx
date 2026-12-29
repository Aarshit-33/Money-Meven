import type { ComponentType, ReactNode } from 'react';
import { CircleAlert, RotateCw, SearchX } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { describeError } from '@/lib/errors';

interface EmptyStateProps {
    icon?: ComponentType;
    title: string;
    description: string;
    children?: ReactNode;
}

export function EmptyState({ icon: Icon = SearchX, title, description, children }: EmptyStateProps) {
    return (
        <Empty className="rounded-xl border border-dashed bg-card py-10">
            <EmptyHeader>
                <EmptyMedia variant="icon" className="size-12 rounded-full bg-accent text-accent-foreground [&_svg]:size-6!">
                    <Icon />
                </EmptyMedia>
                <EmptyTitle className="text-base font-semibold">{title}</EmptyTitle>
                <EmptyDescription>{description}</EmptyDescription>
            </EmptyHeader>
            {children && <EmptyContent>{children}</EmptyContent>}
        </Empty>
    );
}

export function ErrorState({ error, onRetry, isRetrying }: { error: unknown; onRetry: () => void; isRetrying?: boolean }) {
    const { title, message, canRetry } = describeError(error);
    return (
        <div role="alert">
            <EmptyState icon={CircleAlert} title={title} description={message}>
                {canRetry && (
                    <Button variant="outline" onClick={onRetry} disabled={isRetrying}>
                        {isRetrying ? <Spinner /> : <RotateCw aria-hidden />} Try again
                    </Button>
                )}
            </EmptyState>
        </div>
    );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
    return (
        <div role="status" className="divide-y rounded-xl bg-card ring-1 ring-border">
            <span className="sr-only">Loading</span>
            {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="flex min-h-16 items-center gap-3 px-4 py-3">
                    <Skeleton className="size-10 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-2/5" />
                        <Skeleton className="h-3 w-1/4" />
                    </div>
                    <Skeleton className="h-4 w-20" />
                </div>
            ))}
        </div>
    );
}

interface QueryViewProps<T> {
    query: { error: unknown; isFetching: boolean; refetch: () => unknown };
    data: T | undefined;
    loading?: ReactNode;
    children: (data: T) => ReactNode;
}

/** The one place that decides between loading, failed and ready, so every screen behaves the same. */
export function QueryView<T>({ query, data, loading = <ListSkeleton />, children }: QueryViewProps<T>) {
    if (data === undefined) {
        if (!query.error) return loading;
        return <ErrorState error={query.error} onRetry={() => query.refetch()} isRetrying={query.isFetching} />;
    }
    return (
        <>
            {/* Keep showing what was loaded before, but say that it may be old. */}
            {query.error != null && (
                <Alert className="mb-3">
                    <CircleAlert />
                    <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                        This may be out of date. {describeError(query.error).message}
                        <Button size="sm" variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}>Refresh</Button>
                    </AlertDescription>
                </Alert>
            )}
            {children(data)}
        </>
    );
}
