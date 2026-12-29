import { useState } from 'react';
import { PieChart } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { useReport } from '@/api/reports';
import { useAllWallets } from '@/api/wallets';
import { PageHeader, SectionTitle } from '@/components/page-header';
import { EmptyState, QueryView } from '@/components/states';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip } from '@/components/ui/chart';
import type { ChartConfig } from '@/components/ui/chart';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { totalsByCurrency } from '@/lib/currency';
import { formatMoney, formatMonth, formatShortMoney, sumMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ReportSummary } from '@/types';

const CHART = {
    income: { label: 'Money in', color: 'var(--chart-1)' },
    expense: { label: 'Money out', color: 'var(--chart-2)' },
} satisfies ChartConfig;

const CARD = 'rounded-xl bg-card p-4 ring-1 ring-border';

export default function ReportsPage() {
    const [months, setMonths] = useState(6);
    const [chosenCurrency, setCurrency] = useState<string | null>(null);
    const currencies = totalsByCurrency(useAllWallets().data ?? []).map((t) => t.currency);
    const currency = chosenCurrency ?? currencies[0] ?? 'INR';
    const report = useReport(months, currency);

    return (
        <>
            <PageHeader title="Reports" description="Settlements are not counted, because paying someone back is not new spending.">
                {currencies.length > 1 && (
                    <NativeSelect aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                        {currencies.map((c) => <NativeSelectOption key={c}>{c}</NativeSelectOption>)}
                    </NativeSelect>
                )}
                <NativeSelect aria-label="Period" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
                    <NativeSelectOption value={1}>This month</NativeSelectOption>
                    <NativeSelectOption value={3}>Last 3 months</NativeSelectOption>
                    <NativeSelectOption value={6}>Last 6 months</NativeSelectOption>
                    <NativeSelectOption value={12}>Last 12 months</NativeSelectOption>
                </NativeSelect>
            </PageHeader>
            <QueryView query={report} data={report.data} loading={<Skeleton className="h-96 rounded-xl" />}>
                {(data) => (
                    <div className={cn('transition-opacity', report.isPlaceholderData && 'opacity-60')} aria-busy={report.isPlaceholderData}>
                        <ReportView report={data} currency={currency} />
                    </div>
                )}
            </QueryView>
        </>
    );
}

function ReportView({ report, currency }: { report: ReportSummary; currency: string }) {
    const income = sumMoney(report.months.map((m) => m.income));
    const expense = sumMoney(report.months.map((m) => m.expense));
    if (income === 0 && expense === 0) {
        return <EmptyState icon={PieChart} title="Nothing to show yet" description="Your income and expenses in this period will appear here." />;
    }

    return (
        <div className="space-y-6">
            <dl className="grid gap-3 sm:grid-cols-3">
                {([['Money in', income], ['Money out', expense], [income >= expense ? 'Saved' : 'Spent more than earned', Math.abs(sumMoney([income, -expense]))]] as const).map(([label, amount]) => (
                    <div key={label} className={cn(CARD, 'max-sm:flex max-sm:items-baseline max-sm:justify-between max-sm:gap-3')}>
                        <dt className="text-sm text-muted-foreground">{label}</dt>
                        <dd className="text-lg font-semibold tabular-nums wrap-anywhere sm:mt-1 sm:text-xl">{formatMoney(amount, currency)}</dd>
                    </div>
                ))}
            </dl>
            {report.months.length > 1 && <MonthChart months={report.months} currency={currency} />}
            <Categories categories={report.categories} total={expense} currency={currency} />
        </div>
    );
}

function MonthChart({ months, currency }: { months: ReportSummary['months']; currency: string }) {
    const data = months.map((m) => ({ month: m.month, income: Number(m.income), expense: Number(m.expense) }));
    // Narrow enough for two bars per month on a phone.
    const barSize = months.length > 6 ? 8 : 16;
    return (
        <section className={CARD}>
            <SectionTitle>Month by month</SectionTitle>
            <ChartContainer config={CHART} className="aspect-auto h-64 w-full">
                <BarChart data={data} barGap={2} accessibilityLayer margin={{ left: 0, right: 0 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} tickFormatter={(m: string) => formatMonth(m, 'short')} />
                    <YAxis width={56} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatShortMoney(v, currency)} />
                    <ChartTooltip
                        content={({ active, payload, label }) => active && payload?.length ? (
                            <div className="space-y-1 rounded-lg border bg-popover px-3 py-2 text-sm shadow-md">
                                <p className="font-medium">{formatMonth(String(label))}</p>
                                {(['income', 'expense'] as const).map((key) => (
                                    <p key={key} className="flex items-center gap-2">
                                        <span className="size-2.5 rounded-xs" style={{ background: CHART[key].color }} />
                                        {CHART[key].label}
                                        <span className="ml-auto pl-3 font-medium tabular-nums">{formatMoney((payload[0].payload as Record<typeof key, number>)[key], currency)}</span>
                                    </p>
                                ))}
                            </div>
                        ) : null}
                    />
                    <ChartLegend itemSorter={null} content={<ChartLegendContent className="text-sm" />} />
                    <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} barSize={barSize} isAnimationActive={false} />
                    <Bar dataKey="expense" fill="var(--color-expense)" radius={[4, 4, 0, 0]} barSize={barSize} isAnimationActive={false} />
                </BarChart>
            </ChartContainer>
            <details className="mt-3 text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary pointer-fine:min-h-9">Show the exact amounts</summary>
                <div className="overflow-x-auto">
                    <table className="w-full tabular-nums">
                        <thead>
                            <tr className="border-b text-left text-muted-foreground">
                                <th scope="col" className="py-2 font-medium">Month</th>
                                <th scope="col" className="py-2 pl-3 text-right font-medium">Money in</th>
                                <th scope="col" className="py-2 pl-3 text-right font-medium">Money out</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {data.map((m) => (
                                <tr key={m.month}>
                                    <th scope="row" className="py-2 text-left font-normal">{formatMonth(m.month)}</th>
                                    <td className="py-2 pl-3 text-right">{formatMoney(m.income, currency)}</td>
                                    <td className="py-2 pl-3 text-right">{formatMoney(m.expense, currency)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </section>
    );
}

function Categories({ categories, total, currency }: { categories: ReportSummary['categories']; total: number; currency: string }) {
    if (total === 0) return null;
    const names = [...new Set(categories.map((c) => c.category))];
    const rows = names
        .map((name) => ({ name, amount: sumMoney(categories.filter((c) => c.category === name).map((c) => c.amount)) }))
        .sort((a, b) => b.amount - a.amount);

    return (
        <section className={CARD}>
            <SectionTitle>Where the money went</SectionTitle>
            <ul className="space-y-4">
                {rows.map(({ name, amount }) => (
                    <li key={name}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                            <span className="min-w-0 truncate font-medium">{name}</span>
                            <span className="shrink-0 tabular-nums">
                                {formatMoney(amount, currency)} <span className="inline-block w-10 text-right text-muted-foreground">{Math.round((amount / total) * 100)}%</span>
                            </span>
                        </div>
                        <div aria-hidden className="h-2 rounded-full bg-muted">
                            <div className="h-full min-w-1 rounded-full bg-chart-2" style={{ width: `${(amount / rows[0].amount) * 100}%` }} />
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}
