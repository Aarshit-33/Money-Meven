import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import * as bcrypt from 'bcrypt';
import { User } from '@prisma/client';

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) { }

    async create(data: CreateUserDto): Promise<User> {
        const existing = await this.prisma.user.findUnique({
            where: { email: data.email },
        });
        if (existing) {
            throw new ConflictException('User already exists');
        }

        const existingUsername = await this.prisma.user.findUnique({
            where: { username: data.username },
        });
        if (existingUsername) {
            throw new ConflictException('Username already taken');
        }

        const salt = await bcrypt.genSalt();
        const passwordHash = await bcrypt.hash(data.password, salt);

        return this.prisma.user.create({
            data: {
                email: data.email,
                username: data.username,
                name: data.name,
                passwordHash,
            },
        });
    }



    async findByEmail(email: string): Promise<User | null> {
        return this.prisma.user.findUnique({
            where: { email },
        });
    }
}
