import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GroupLedger, Prisma } from '@prisma/client';
import { CreateGroupLedgerDto } from './dto/group-ledger.dto';
import { UsersService } from '../users/users.service';
import { loadBalances } from '../settlements/load-balances';
import { findMember, lockOpenGroup, lockWholeGroup } from './open-group';
import { isDemoUser } from '../demo/demo-accounts';

@Injectable()
export class GroupLedgersService {
    constructor(
        private prisma: PrismaService,
        private usersService: UsersService
    ) { }

    async addMember(requesterId: string, ledgerId: string, email: string) {
        // 1. Verify Requester is Member. Any member may add others.
        if (!(await findMember(this.prisma, ledgerId, requesterId))) {
            throw new ForbiddenException('You are not a member of this group');
        }

        // 2. Find User to Add
        const userToAdd = await this.usersService.findByEmail(email);
        // Demo and real accounts never share a group. This is the only way into a group, so bills and payments
        // can't cross over either. The answer is the same as for an unknown email, so visitors can't look up who has an account.
        if (!userToAdd || isDemoUser(requesterId) !== isDemoUser(userToAdd.id)) {
            throw new NotFoundException('User with this email not found');
        }

        // 3. Add Member. Someone who left gets their old place back, together with their old bills.
        return this.prisma.$transaction(async (tx) => {
            await lockOpenGroup(tx, ledgerId, requesterId);
            if (await findMember(tx, ledgerId, userToAdd.id)) {
                throw new ConflictException('User is already a member of this group');
            }
            return tx.ledgerMember.upsert({
                where: { ledgerId_userId: { ledgerId, userId: userToAdd.id } },
                create: { ledgerId, userId: userToAdd.id, role: 'MEMBER' },
                update: { leftAt: null },
                include: {
                    user: {
                        select: { id: true, name: true, username: true }
                    }
                }
            });
        });
    }

    /** Leaving, or removing someone else as the admin. Only for people who are settled up, so nobody can walk away from a debt. */
    async removeMember(userId: string, ledgerId: string, memberId: string): Promise<void> {
        await this.prisma.$transaction(async (tx) => {
            const { me, target } = await this.lockMembers(tx, userId, ledgerId, memberId);
            const isLeaving = target.id === me.id;
            if (!isLeaving && me.role !== 'ADMIN') throw new ForbiddenException("Only the group's admin can remove members");
            if (isLeaving && me.role === 'ADMIN') {
                const others = await tx.ledgerMember.count({ where: { ledgerId, leftAt: null, id: { not: me.id } } });
                throw new ConflictException(others
                    ? 'You are the admin. Make someone else the admin first, then you can leave.'
                    : 'You are the only member. Delete the group instead.');
            }

            const name = target.user.name || target.user.username;
            const isTheirs = { OR: [{ payerId: target.id }, { payeeId: target.id }] };
            if (await tx.settlement.count({ where: { ledgerId, status: 'PENDING', ...isTheirs } })) {
                throw new ConflictException(`A payment ${isLeaving ? 'of yours' : `from or to ${name}`} is still waiting for approval. It must be answered first.`);
            }
            if ((await loadBalances(tx, ledgerId)).get(target.id) !== 0) {
                throw new ConflictException(isLeaving ? 'You are not settled up yet. Settle up first, then you can leave.' : `${name} is not settled up yet. They must settle up first.`);
            }
            await tx.ledgerMember.update({ where: { id: target.id }, data: { leftAt: new Date() } });
        });
    }

    /** A group always has exactly one admin, so the current one hands the role over. */
    async makeAdmin(userId: string, ledgerId: string, memberId: string): Promise<void> {
        await this.prisma.$transaction(async (tx) => {
            const { me, target } = await this.lockMembers(tx, userId, ledgerId, memberId);
            if (me.role !== 'ADMIN') throw new ForbiddenException("Only the group's admin can choose a new admin");
            await tx.ledgerMember.update({ where: { id: me.id }, data: { role: 'MEMBER' } });
            await tx.ledgerMember.update({ where: { id: target.id }, data: { role: 'ADMIN' } });
        });
    }

    private async lockMembers(tx: Prisma.TransactionClient, userId: string, ledgerId: string, memberId: string) {
        await lockWholeGroup(tx, ledgerId);
        await lockOpenGroup(tx, ledgerId, userId);
        const members = await tx.ledgerMember.findMany({ where: { ledgerId, leftAt: null }, include: { user: { select: { name: true, username: true } } } });
        const target = members.find((m) => m.id === memberId);
        if (!target) throw new NotFoundException('This person is not in the group any more');
        return { me: members.find((m) => m.userId === userId)!, target };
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
            await lockWholeGroup(tx, id);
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
        const member = await findMember(this.prisma, ledgerId, userId);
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
                    some: { userId, leftAt: null },
                },
            },
            orderBy: { updatedAt: 'desc' },
        });
    }

    async findOne(id: string, userId: string) {
        // Ensure user is a member
        if (!(await findMember(this.prisma, id, userId))) {
            throw new ForbiddenException('Access denied or ledger not found');
        }

        return this.prisma.groupLedger.findUnique({
            where: { id },
            include: {
                members: {
                    where: { leftAt: null },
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
