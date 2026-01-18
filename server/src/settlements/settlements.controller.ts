import { Controller, Get, Post, Patch, Body, Query, Param, UseGuards, Request } from '@nestjs/common';
import { SettlementsService } from './settlements.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Request as ExpressRequest } from 'express';
import { SettlementStatus } from '@prisma/client';

@UseGuards(JwtAuthGuard)
@Controller('settlements')
export class SettlementsController {
    constructor(private readonly service: SettlementsService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: { ledgerId: string; payeeId: string; amount: number }) {
        return this.service.create(req.user.userId, data);
    }

    @Get()
    findAll(@Request() req: ExpressRequest & { user: { userId: string } }, @Query('ledgerId') ledgerId?: string) {
        return this.service.findAll(req.user.userId, ledgerId);
    }

    @Get('balances')
    getBalances(@Request() req: ExpressRequest & { user: { userId: string } }, @Query('ledgerId') ledgerId: string) {
        return this.service.getBalances(req.user.userId, ledgerId);
    }

    @Patch(':id')
    updateStatus(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string,
        @Body() data: { status: SettlementStatus }
    ) {
        return this.service.updateStatus(req.user.userId, id, data.status);
    }
}
