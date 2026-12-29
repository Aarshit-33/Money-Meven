import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { describeError } from '@/lib/errors';

interface LoadMoreProps {
    list: {
        items: unknown[] | undefined;
        total: number;
        hasNextPage: boolean;
        isFetchingNextPage: boolean;
        isFetchNextPageError: boolean;
        error: unknown;
        fetchNextPage: () => unknown;
    };
}

/** Loads the next page when it scrolls into view. The button also works with a keyboard, or after an error. */
export function LoadMore({ list }: LoadMoreProps) {
    const { items, total, hasNextPage, isFetchingNextPage, isFetchNextPageError, error, fetchNextPage } = list;
    const ref = useRef<HTMLDivElement>(null);
    const loadsByItself = hasNextPage && !isFetchingNextPage && !isFetchNextPageError;

    useEffect(() => {
        if (!loadsByItself || !ref.current) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) fetchNextPage();
        }, { rootMargin: '400px' });
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, [loadsByItself, fetchNextPage]);

    if (!hasNextPage) return null;
    return (
        <div ref={ref} className="flex flex-col items-center gap-2 py-4 text-sm text-muted-foreground">
            {isFetchNextPageError && <p role="alert">{describeError(error).message}</p>}
            <Button variant="outline" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                {isFetchingNextPage && <Spinner />}
                {isFetchNextPageError ? 'Try again' : 'Load more'}
            </Button>
            <p>Showing {items?.length ?? 0} of {total.toLocaleString('en-IN')}</p>
        </div>
    );
}
