import { BadRequestException, Injectable, ConflictException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { ChangePasswordDto, UpdateProfileDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';
import { User } from '@prisma/client';
import { DEMO_USERS, isDemoEmail, rejectDemoAccount } from '../demo/demo-accounts';

/** A user without the password hash. The only shape that may be sent to a client. */
export type SafeUser = Omit<User, 'passwordHash'>;

export function withoutPassword(user: User): SafeUser {
    const { id, email, username, name, createdAt, updatedAt } = user;
    return { id, email, username, name, createdAt, updatedAt };
}

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) { }

    async create(data: CreateUserDto): Promise<SafeUser> {
        const existing = await this.findByEmail(data.email);
        // The demo accounts are created at the first demo login. Until then, nobody may take their place.
        if (existing || isDemoEmail(data.email)) {
            throw new ConflictException('User already exists');
        }

        const existingUsername = await this.prisma.user.findUnique({
            where: { username: data.username },
        });
        if (existingUsername || DEMO_USERS.some((user) => user.username === data.username)) {
            throw new ConflictException('Username already taken');
        }

        const salt = await bcrypt.genSalt();
        const passwordHash = await bcrypt.hash(data.password, salt);

        const user = await this.prisma.user.create({
            data: {
                email: data.email,
                username: data.username,
                name: data.name,
                passwordHash,
            },
        });
        return withoutPassword(user);
    }

    async getProfile(userId: string): Promise<SafeUser> {
        return withoutPassword(await this.findById(userId));
    }

    async updateProfile(userId: string, data: UpdateProfileDto): Promise<SafeUser> {
        rejectDemoAccount(userId);
        await this.findById(userId);
        return withoutPassword(await this.prisma.user.update({ where: { id: userId }, data: { name: data.name } }));
    }

    async changePassword(userId: string, data: ChangePasswordDto): Promise<void> {
        rejectDemoAccount(userId);
        const user = await this.findById(userId);
        // 400 and not 401: the user is logged in, only the typed password is wrong.
        if (!(await bcrypt.compare(data.currentPassword, user.passwordHash))) {
            throw new BadRequestException('Your current password is wrong');
        }
        const passwordHash = await bcrypt.hash(data.newPassword, await bcrypt.genSalt());
        await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    }

    private async findById(userId: string): Promise<User> {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new UnauthorizedException('This account no longer exists');
        return user;
    }

    async findByEmail(email: string): Promise<User | null> {
        return this.prisma.user.findUnique({
            where: { email: email.trim().toLowerCase() },
        });
    }
}
