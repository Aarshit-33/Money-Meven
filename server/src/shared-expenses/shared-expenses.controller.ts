import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards, Request } from '@nestjs/common';
import { SharedExpensesService } from './shared-expenses.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Request as ExpressRequest } from 'express';

@UseGuards(JwtAuthGuard)
@Controller('shared-expenses')
export class SharedExpensesController {
    constructor(private readonly service: SharedExpensesService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: any) {
        return this.service.create(req.user.userId, data);
    }

    @Get()
    findAll(@Request() req: ExpressRequest & { user: { userId: string } }, @Query('ledgerId') ledgerId: string) {
        return this.service.findAll(req.user.userId, ledgerId);
    }

    @Patch(':id')
    update(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string,
        @Body() data: { amount?: number; description?: string; payerId?: string; splits?: { userId: string; amount: number }[] }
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
