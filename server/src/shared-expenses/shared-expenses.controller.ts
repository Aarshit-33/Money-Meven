import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards, Request, Res } from '@nestjs/common';
import { SharedExpensesService } from './shared-expenses.service';
import { CreateSharedExpenseDto, SharedExpenseQueryDto, UpdateSharedExpenseDto } from './dto/shared-expense.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { Request as ExpressRequest, Response } from 'express';

@UseGuards(JwtAuthGuard)
@Controller('shared-expenses')
export class SharedExpensesController {
    constructor(private readonly service: SharedExpensesService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: CreateSharedExpenseDto) {
        return this.service.create(req.user.userId, data);
    }

    @Get()
    async findAll(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Query() query: SharedExpenseQueryDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        const { items, total } = await this.service.findAll(req.user.userId, query);
        res.setHeader('X-Total-Count', total);
        return items;
    }

    @Patch(':id')
    update(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string,
        @Body() data: UpdateSharedExpenseDto
    ) {
        return this.service.update(req.user.userId, id, data);
    }

    @Delete(':id')
    delete(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string
    ) {
        return this.service.delete(req.user.userId, id);
    }
}
