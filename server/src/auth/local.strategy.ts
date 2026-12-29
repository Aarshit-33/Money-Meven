import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SafeUser } from '../users/users.service';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
    constructor(private authService: AuthService) {
        super({ usernameField: 'email' });
    }

    // Runs before request validation, so the types have to be checked here.
    async validate(email: unknown, pass: unknown): Promise<SafeUser> {
        const user =
            typeof email === 'string' && typeof pass === 'string'
                ? await this.authService.validateUser(email, pass)
                : null;
        if (!user) {
            throw new UnauthorizedException('Wrong email or password');
        }
        return user;
    }
}
