import { Controller, Get, Post, Body, UseGuards, Request, Param } from '@nestjs/common';
import { Request as ExpressRequest } from 'express';
import { WalletsService } from './wallets.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Prisma } from '@prisma/client';

@UseGuards(JwtAuthGuard)
@Controller('wallets')
export class WalletsController {
    constructor(private readonly walletsService: WalletsService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: Prisma.WalletCreateWithoutUserInput) {
        return this.walletsService.create(req.user.userId, data);
    }

    @Get()
    findAll(@Request() req: ExpressRequest & { user: { userId: string } }) {
        return this.walletsService.findAll(req.user.userId);
    }

    @Get(':id')
    findOne(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string) {
        return this.walletsService.findOne(id, req.user.userId);
    }
}
