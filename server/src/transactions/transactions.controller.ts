import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, Request, Query, Res } from '@nestjs/common';
import { Request as ExpressRequest, Response } from 'express';
import { TransactionsService } from './transactions.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TransactionQueryDto } from './dto/transaction-query.dto';
import { CreateTransactionDto, UpdateTransactionDto } from './dto/transaction.dto';

@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionsController {
    constructor(private readonly transactionsService: TransactionsService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() body: CreateTransactionDto) {
        return this.transactionsService.create(req.user.userId, body);
    }

    @Get()
    async findAll(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Query() query: TransactionQueryDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        const { items, total } = await this.transactionsService.findAll(req.user.userId, query);
        res.setHeader('X-Total-Count', total);
        return items;
    }

    @Patch(':id')
    update(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string,
        @Body() body: UpdateTransactionDto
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
