import axios from 'axios';
import { MutationCache, QueryClient } from '@tanstack/react-query';

export const queryClient: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
        // One payment can change wallets, lists, balances and reports, so everything on screen is refreshed.
        // Also after an error: the server may have saved it, or someone else changed it first.
        onSettled: () => {
            void queryClient.invalidateQueries();
        },
    }),
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            // Fail at once when offline, instead of showing a loading screen that never ends.
            networkMode: 'always',
            refetchOnReconnect: true,
            // Trying again can fix a lost connection or a busy server, but not a 403 or 404.
            retry: (failures, error) => {
                const status = axios.isAxiosError(error) ? error.response?.status : undefined;
                return failures < 2 && navigator.onLine && (status === undefined || status >= 500);
            },
        },
        // Never repeated automatically: that could save the same payment twice.
        mutations: { networkMode: 'always', retry: false },
    },
});
