import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReportQueryDto } from './dto/report-query.dto';

export interface MonthRow {
    month: string;
    income: Prisma.Decimal;
    expense: Prisma.Decimal;
}

export interface CategoryRow {
    month: string;
    category: string;
    amount: Prisma.Decimal;
}

@Injectable()
export class ReportsService {
    constructor(private prisma: PrismaService) { }

    /** Income and expense per month, and expenses per category. The database does the adding up. */
    async summary(userId: string, { months, timezone, currency }: ReportQueryDto) {
        const [monthRows, categoryRows] = await Promise.all([
            // generate_series makes a row for every month, so months without transactions show as 0.
            this.prisma.$queryRaw<MonthRow[]>`
                WITH entries AS (${this.entries(userId, timezone, currency)}),
                     this_month AS (SELECT date_trunc('month', now() AT TIME ZONE ${timezone}) AS start)
                SELECT to_char(m, 'YYYY-MM') AS "month",
                       COALESCE(SUM(e.amount) FILTER (WHERE e.type = 'INCOME'), 0) AS "income",
                       COALESCE(SUM(e.amount) FILTER (WHERE e.type = 'EXPENSE'), 0) AS "expense"
                FROM this_month t
                CROSS JOIN LATERAL generate_series(t.start - make_interval(months => ${months - 1}::int), t.start, interval '1 month') AS m
                LEFT JOIN entries e ON e.month = m
                GROUP BY m
                ORDER BY m`,
            this.prisma.$queryRaw<CategoryRow[]>`
                WITH entries AS (${this.entries(userId, timezone, currency)})
                SELECT to_char(e.month, 'YYYY-MM') AS "month",
                       COALESCE(NULLIF(TRIM(e.category), ''), 'Uncategorised') AS "category",
                       SUM(e.amount) AS "amount"
                FROM entries e
                WHERE e.type = 'EXPENSE'
                  AND e.month >= date_trunc('month', now() AT TIME ZONE ${timezone}) - make_interval(months => ${months - 1}::int)
                GROUP BY 1, 2
                ORDER BY 1, 3 DESC, 2`,
        ]);
        return { months: monthRows, categories: categoryRows };
    }

    /** The user's income and expenses, each with its month in the user's own time zone. Dates are stored in UTC. */
    private entries(userId: string, timezone: string, currency: string) {
        return Prisma.sql`
            SELECT t."type"::text AS type, t."amount" AS amount, t."category" AS category,
                   date_trunc('month', t."date" AT TIME ZONE 'UTC' AT TIME ZONE ${timezone}) AS month
            FROM "wallet_transactions" t
            JOIN "wallets" w ON w."id" = t."walletId"
            WHERE w."userId" = ${userId} AND w."currency" = ${currency} AND t."deletedAt" IS NULL AND t."type" IN ('INCOME', 'EXPENSE')`;
    }
}
