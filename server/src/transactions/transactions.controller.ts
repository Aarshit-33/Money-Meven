import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, Request, Query } from '@nestjs/common';
import { Request as ExpressRequest } from 'express';
import { TransactionsService } from './transactions.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TransactionType } from '@prisma/client';

@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionsController {
    constructor(private readonly transactionsService: TransactionsService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() body: { walletId: string; type: TransactionType; amount: number; category?: string; description?: string }) {
        return this.transactionsService.create(req.user.userId, body);
    }

    @Get()
    findAll(@Request() req: ExpressRequest & { user: { userId: string } }, @Query('walletId') walletId?: string) {
        return this.transactionsService.findAll(req.user.userId, walletId);
    }

    @Patch(':id')
    update(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string,
        @Body() body: { walletId?: string; type?: TransactionType; amount?: number; category?: string; description?: string }
    ) {
        return this.transactionsService.update(req.user.userId, id, body);
    }

    @Delete(':id')
    delete(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string
    ) {
        return this.transactionsService.delete(req.user.userId, id);
    }
}
