import { Controller, Get, Post, Patch, Delete, Body, UseGuards, Request, Param, Query, HttpCode } from '@nestjs/common';
import { Request as ExpressRequest } from 'express';
import { WalletsService } from './wallets.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { RemoveWalletQueryDto } from './dto/remove-wallet.dto';
import { RenameDto } from '../common/rename.dto';

@UseGuards(JwtAuthGuard)
@Controller('wallets')
export class WalletsController {
    constructor(private readonly walletsService: WalletsService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: CreateWalletDto) {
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

    @Patch(':id')
    rename(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string, @Body() data: RenameDto) {
        return this.walletsService.rename(req.user.userId, id, data.name);
    }

    @Delete(':id')
    remove(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string, @Query() query: RemoveWalletQueryDto) {
        return this.walletsService.remove(req.user.userId, id, query.moveTo);
    }

    @Post(':id/restore')
    @HttpCode(200)
    restore(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string) {
        return this.walletsService.restore(req.user.userId, id);
    }
}
