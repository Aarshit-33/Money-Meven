import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { ReportSummary } from '@/types';

export function useReport(months: number, currency: string) {
    return useQuery({
        queryKey: ['reports', months, currency],
        queryFn: async () => {
            // The user's own time zone decides which month a late-night expense belongs to.
            const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            return (await api.get<ReportSummary>('/reports/summary', { params: { months, currency, timezone } })).data;
        },
        placeholderData: (previous) => previous,
    });
}
