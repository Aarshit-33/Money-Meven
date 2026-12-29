import { useInfiniteQuery } from '@tanstack/react-query';
import { getPage } from '@/lib/api';
import type { Page } from '@/lib/api';

const PAGE_SIZE = 30;

/** Loads a long list one page at a time, so thousands of rows open as fast as thirty. */
export function useLongList<T extends { id: string }>(
    key: string,
    url: string,
    filters: Record<string, string | undefined> = {},
    options: { keepPrevious?: boolean } = {},
) {
    const query = useInfiniteQuery({
        queryKey: [key, 'list', filters],
        queryFn: ({ pageParam }) => getPage<T>(url, { ...filters, limit: PAGE_SIZE, offset: pageParam }),
        initialPageParam: 0,
        getNextPageParam: (last: Page<T>, _pages, offset: number) =>
            last.items.length > 0 && offset + last.items.length < last.total ? offset + last.items.length : undefined,
        placeholderData: options.keepPrevious ? (previous) => previous : undefined,
    });

    // A row can move to the next page when a new one is added on top. Show it only once.
    const seen = new Set<string>();
    const items = query.data?.pages.flatMap((page) => page.items).filter(({ id }) => !seen.has(id) && seen.add(id));
    return { ...query, items, total: query.data?.pages.at(-1)?.total ?? 0 };
}
