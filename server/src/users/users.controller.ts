import { Body, Controller, Get, HttpCode, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Request as ExpressRequest } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ChangePasswordDto, UpdateProfileDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
    constructor(private readonly service: UsersService) { }

    @Get('me')
    getMe(@Request() req: ExpressRequest & { user: { userId: string } }) {
        return this.service.getProfile(req.user.userId);
    }

    @Patch('me')
    updateMe(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: UpdateProfileDto) {
        return this.service.updateProfile(req.user.userId, data);
    }

    @UseGuards(ThrottlerGuard)
    @Post('me/password')
    @HttpCode(204)
    changePassword(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: ChangePasswordDto) {
        return this.service.changePassword(req.user.userId, data);
    }
}
