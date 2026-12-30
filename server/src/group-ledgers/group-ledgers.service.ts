import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GroupLedger } from '@prisma/client';
import { CreateGroupLedgerDto } from './dto/group-ledger.dto';
import { UsersService } from '../users/users.service';
import { loadBalances } from '../settlements/load-balances';
import { lockOpenGroup } from './open-group';
import { isDemoUser } from '../demo/demo-accounts';

@Injectable()
export class GroupLedgersService {
    constructor(
        private prisma: PrismaService,
        private usersService: UsersService
    ) { }

    async addMember(requesterId: string, ledgerId: string, email: string) {
        // 1. Verify Requester is Member (and maybe Admin? limiting to just member for now is friendlier)
        const requesterParams = { ledgerId_userId: { ledgerId, userId: requesterId } };
        const requester = await this.prisma.ledgerMember.findUnique({
            where: requesterParams
        });

        if (!requester) {
            throw new ForbiddenException('You are not a member of this group');
        }

        // 2. Find User to Add
        const userToAdd = await this.usersService.findByEmail(email);
        // Demo and real accounts never share a group. This is the only way into a group, so bills and payments
        // can't cross over either. The answer is the same as for an unknown email, so visitors can't look up who has an account.
        if (!userToAdd || isDemoUser(requesterId) !== isDemoUser(userToAdd.id)) {
            throw new NotFoundException('User with this email not found');
        }

        // 3. Check for existing membership
        const existingMember = await this.prisma.ledgerMember.findUnique({
            where: {
                ledgerId_userId: {
                    ledgerId,
                    userId: userToAdd.id
                }
            }
        });

        if (existingMember) {
            throw new ConflictException('User is already a member of this group');
        }

        // 4. Add Member
        return this.prisma.$transaction(async (tx) => {
            await lockOpenGroup(tx, ledgerId);
            return tx.ledgerMember.create({
                data: {
                    ledgerId,
                    userId: userToAdd.id,
                    role: 'MEMBER'
                },
                include: {
                    user: {
                        select: { id: true, name: true, username: true }
                    }
                }
            });
        });
    }

    async rename(userId: string, id: string, name: string): Promise<GroupLedger> {
        await this.checkAdmin(userId, id, 'rename');
        return this.prisma.$transaction(async (tx) => {
            await lockOpenGroup(tx, id);
            return tx.groupLedger.update({ where: { id }, data: { name } });
        });
    }

    async reopen(userId: string, id: string): Promise<GroupLedger> {
        await this.checkAdmin(userId, id, 'reopen');
        return this.prisma.groupLedger.update({ where: { id }, data: { status: 'ACTIVE' } });
    }

    /** Deletes a group that was never used. One with history is archived, but only when nobody owes anything. */
    async remove(userId: string, id: string): Promise<{ result: 'DELETED' | 'ARCHIVED' }> {
        await this.checkAdmin(userId, id, 'delete');
        return this.prisma.$transaction(async (tx) => {
            // Waits for bills and payments being saved right now, and makes later ones wait for the result.
            await tx.$queryRaw`SELECT "id" FROM "group_ledgers" WHERE "id" = ${id} FOR UPDATE`;
            await lockOpenGroup(tx, id);

            const inGroup = { where: { ledgerId: id } };
            if (await tx.sharedExpense.count(inGroup) + await tx.settlement.count(inGroup) === 0) {
                await tx.ledgerMember.deleteMany(inGroup);
                await tx.groupLedger.delete({ where: { id } });
                return { result: 'DELETED' };
            }

            if (await tx.settlement.count({ where: { ledgerId: id, status: 'PENDING' } })) {
                throw new ConflictException('A payment in this group is still waiting for approval. It must be answered first.');
            }
            const balances = await loadBalances(tx, id);
            if ([...balances.values()].some((cents) => cents !== 0)) {
                throw new ConflictException('Someone still owes money in this group. Everyone must settle up first.');
            }
            await tx.groupLedger.update({ where: { id }, data: { status: 'ARCHIVED' } });
            return { result: 'ARCHIVED' };
        });
    }

    private async checkAdmin(userId: string, ledgerId: string, action: 'rename' | 'delete' | 'reopen') {
        const member = await this.prisma.ledgerMember.findUnique({ where: { ledgerId_userId: { ledgerId, userId } } });
        if (!member) throw new ForbiddenException('Access denied or ledger not found');
        if (member.role !== 'ADMIN') throw new ForbiddenException(`Only the group's admin can ${action} it`);
    }

    async create(userId: string, data: CreateGroupLedgerDto) {
        return this.prisma.$transaction(async (tx) => {
            // 1. Create the Ledger
            const ledger = await tx.groupLedger.create({
                data: {
                    name: data.name,
                    type: data.type,
                    currency: data.currency || 'INR',
                },
            });

            // 2. Add Creator as ADMIN Member
            await tx.ledgerMember.create({
                data: {
                    ledgerId: ledger.id,
                    userId,
                    role: 'ADMIN',
                },
            });

            return ledger;
        });
    }

    async findAll(userId: string): Promise<GroupLedger[]> {
        return this.prisma.groupLedger.findMany({
            where: {
                members: {
                    some: { userId },
                },
            },
            orderBy: { updatedAt: 'desc' },
        });
    }

    async findOne(id: string, userId: string) {
        // Ensure user is a member
        const member = await this.prisma.ledgerMember.findUnique({
            where: {
                ledgerId_userId: {
                    ledgerId: id,
                    userId,
                },
            },
        });

        if (!member) {
            throw new ForbiddenException('Access denied or ledger not found');
        }

        return this.prisma.groupLedger.findUnique({
            where: { id },
            include: {
                members: {
                    include: { user: { select: { id: true, name: true, username: true } } },
                },
                expenses: {
                    where: { deletedAt: null },
                    orderBy: { date: 'desc' },
                    take: 20, // Limit for summary
                    include: {
                        payer: {
                            include: {
                                user: {
                                    select: { name: true, username: true }
                                }
                            }
                        },
                        splits: {
                            include: {
                                member: {
                                    include: {
                                        user: {
                                            select: { name: true, username: true }
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
            },
        });
    }
}
