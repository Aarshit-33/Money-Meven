import { ConflictException, NotFoundException } from '@nestjs/common';
import { LedgerStatus, Prisma } from '@prisma/client';

/**
 * Every change inside a group calls this first. Changes can run side by side,
 * but archiving or deleting the group waits for them, and they wait for it.
 */
export async function lockOpenGroup(tx: Prisma.TransactionClient, ledgerId: string) {
    const [group] = await tx.$queryRaw<{ status: LedgerStatus }[]>`
        SELECT "status"::text AS "status" FROM "group_ledgers" WHERE "id" = ${ledgerId} FOR SHARE`;
    if (!group) throw new NotFoundException('Group not found');
    if (group.status === 'ARCHIVED') {
        throw new ConflictException('This group is archived. Its admin can reopen it.');
    }
}
