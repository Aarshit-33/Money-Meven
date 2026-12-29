import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GroupLedger } from '@prisma/client';
import { CreateGroupLedgerDto } from './dto/group-ledger.dto';
import { UsersService } from '../users/users.service';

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
        if (!userToAdd) {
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
        return this.prisma.ledgerMember.create({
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
