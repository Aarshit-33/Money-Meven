import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { DEMO_PASSWORD, DEMO_USER_IDS, DEMO_USERS, isDemoEmail } from './demo-accounts';
import { buildDemoData } from './demo-data';

const LIFETIME = 60 * 60 * 1000;

/** Keeps the shared demo accounts filled with fresh sample data. Never touches any other account. */
@Injectable()
export class DemoService {
    private readonly logger = new Logger(DemoService.name);

    constructor(private prisma: PrismaService) { }

    /** Runs before a login to a demo account. If the sample data is over an hour old, it is replaced, so nobody finds what an earlier visitor left. */
    async prepareFor(email: string) {
        if (!isDemoEmail(email)) return;
        const age = await this.age(this.prisma);
        if (age !== null && age < LIFETIME) return;
        try {
            await this.renew();
        } catch (error) {
            // Older sample data is still a working demo. Only the very first time there is nothing to fall back on.
            if (age === null) throw error;
            this.logger.error('The sample data could not be renewed', error);
        }
    }

    private async renew() {
        const passwordHash = await bcrypt.hash(DEMO_PASSWORD, await bcrypt.genSalt());
        await this.prisma.$transaction(async (tx) => {
            // Two visitors can arrive together. The second one waits here, then sees that the work is done.
            await tx.$queryRaw`SELECT pg_advisory_xact_lock(402)::text`;
            const age = await this.age(tx);
            if (age !== null && age < LIFETIME) return;

            await this.clear(tx);
            const now = new Date();
            for (const user of DEMO_USERS) {
                const data = { ...user, passwordHash, createdAt: now };
                await tx.user.upsert({ where: { id: user.id }, create: data, update: data });
            }
            const sample = buildDemoData(now);
            await tx.wallet.createMany({ data: sample.wallets });
            await tx.groupLedger.createMany({ data: sample.groups });
            await tx.ledgerMember.createMany({ data: sample.members });
            await tx.sharedExpense.createMany({ data: sample.expenses });
            await tx.expenseSplit.createMany({ data: sample.splits });
            await tx.settlement.createMany({ data: sample.settlements });
            await tx.walletTransaction.createMany({ data: sample.transactions });
        }, { maxWait: 10_000, timeout: 20_000 });
    }

    /** Milliseconds since the sample data was made, or null if there is none. The accounts are stamped each time. */
    private async age(db: Prisma.TransactionClient): Promise<number | null> {
        const user = await db.user.findUnique({ where: { id: DEMO_USERS[0].id }, select: { createdAt: true } });
        return user && Date.now() - user.createdAt.getTime();
    }

    /** Removes the wallets of the demo accounts, and groups that have only demo accounts in them. */
    private async clear(tx: Prisma.TransactionClient) {
        const isDemo = { userId: { in: DEMO_USER_IDS } };
        const groups = await tx.groupLedger.findMany({ where: { members: { some: isDemo, every: isDemo } }, select: { id: true } });
        const inGroups = { ledgerId: { in: groups.map((group) => group.id) } };

        await tx.walletTransaction.deleteMany({ where: { wallet: isDemo } });
        await tx.settlement.deleteMany({ where: inGroups });
        await tx.expenseSplit.deleteMany({ where: { expense: inGroups } });
        await tx.sharedExpense.deleteMany({ where: inGroups });
        await tx.ledgerMember.deleteMany({ where: inGroups });
        await tx.groupLedger.deleteMany({ where: { id: inGroups.ledgerId } });
        await tx.wallet.deleteMany({ where: isDemo });
    }
}
