import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { LedgerMember, LedgerStatus, Prisma } from '@prisma/client';

/** The user's place in the group, or null for outsiders and for people who left. */
export function findMember(db: Prisma.TransactionClient, ledgerId: string, userId: string): Promise<LedgerMember | null> {
    return db.ledgerMember.findUnique({ where: { ledgerId_userId: { ledgerId, userId }, leftAt: null } });
}

/**
 * Every change inside a group calls this first. Changes can run side by side,
 * but archiving or deleting the group waits for them, and they wait for it. The same goes for people leaving,
 * so anything that depends on who is in the group must be read after this.
 * With a user id, it also makes sure that this person is in the group.
 */
export async function lockOpenGroup(tx: Prisma.TransactionClient, ledgerId: string, userId?: string) {
    const [group] = await tx.$queryRaw<{ status: LedgerStatus }[]>`
        SELECT "status"::text AS "status" FROM "group_ledgers" WHERE "id" = ${ledgerId} FOR SHARE`;
    if (!group) throw new NotFoundException('Group not found');
    if (userId !== undefined && !(await findMember(tx, ledgerId, userId))) {
        throw new ForbiddenException('You are not a member of this group');
    }
    if (group.status === 'ARCHIVED') {
        throw new ConflictException('This group is archived. Its admin can reopen it.');
    }
}

/** Waits for bills and payments being saved right now, and makes later ones wait for the result. */
export async function lockWholeGroup(tx: Prisma.TransactionClient, ledgerId: string) {
    await tx.$queryRaw`SELECT "id" FROM "group_ledgers" WHERE "id" = ${ledgerId} FOR UPDATE`;
}
