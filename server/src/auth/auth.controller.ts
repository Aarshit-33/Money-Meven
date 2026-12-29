import { Controller, Post, UseGuards, Request, Body } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Request as ExpressRequest } from 'express';
import { AuthService } from './auth.service';
import { LocalAuthGuard } from './local-auth.guard';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { SafeUser } from '../users/users.service';

// Slows down password guessing.
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
    constructor(private authService: AuthService) { }

    @UseGuards(LocalAuthGuard)
    @Post('login')
    login(@Request() req: ExpressRequest & { user: SafeUser }) {
        return this.authService.login(req.user);
    }

    @Post('signup')
    signup(@Body() createUserDto: CreateUserDto) {
        return this.authService.register(createUserDto);
    }
}
