import { Injectable } from '@nestjs/common';
import { SafeUser, UsersService, withoutPassword } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { CreateUserDto } from '../users/dto/create-user.dto';

@Injectable()
export class AuthService {
    constructor(
        private usersService: UsersService,
        private jwtService: JwtService,
    ) { }

    async validateUser(email: string, pass: string): Promise<SafeUser | null> {
        const user = await this.usersService.findByEmail(email);
        if (user && (await bcrypt.compare(pass, user.passwordHash))) {
            return withoutPassword(user);
        }
        return null;
    }

    login(user: SafeUser) {
        const payload = { email: user.email, sub: user.id };
        return {
            access_token: this.jwtService.sign(payload),
            user,
        };
    }

    /** Creates the account and logs the new user in. */
    async register(createUserDto: CreateUserDto) {
        return this.login(await this.usersService.create(createUserDto));
    }
}
