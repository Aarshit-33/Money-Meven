import { Controller, Get, Post, Patch, Body, Query, Param, UseGuards, Request, Res } from '@nestjs/common';
import { SettlementsService } from './settlements.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { Request as ExpressRequest, Response } from 'express';
import { CreateSettlementDto, SettlementQueryDto, UpdateSettlementDto } from './dto/settlement.dto';

@UseGuards(JwtAuthGuard)
@Controller('settlements')
export class SettlementsController {
    constructor(private readonly service: SettlementsService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: CreateSettlementDto) {
        return this.service.create(req.user.userId, data);
    }

    @Get()
    async findAll(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Query() query: SettlementQueryDto,
        @Res({ passthrough: true }) res: Response
    ) {
        const { items, total } = await this.service.findAll(req.user.userId, query);
        res.setHeader('X-Total-Count', total);
        return items;
    }

    @Get('balances')
    getBalances(@Request() req: ExpressRequest & { user: { userId: string } }, @Query('ledgerId') ledgerId: string) {
        return this.service.getBalances(req.user.userId, ledgerId);
    }

    @Patch(':id')
    updateStatus(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string,
        @Body() data: UpdateSettlementDto
    ) {
        return this.service.updateStatus(req.user.userId, id, data);
    }
}
