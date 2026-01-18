import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { GroupLedgersService } from './group-ledgers.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LedgerType } from '@prisma/client';
import { Request as ExpressRequest } from 'express';

@UseGuards(JwtAuthGuard)
@Controller('group-ledgers')
export class GroupLedgersController {
    constructor(private readonly groupLedgersService: GroupLedgersService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: { name: string; type: LedgerType; currency?: string }) {
        return this.groupLedgersService.create(req.user.userId, data);
    }

    @Get()
    findAll(@Request() req: ExpressRequest & { user: { userId: string } }) {
        return this.groupLedgersService.findAll(req.user.userId);
    }

    @Get(':id')
    findOne(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string) {
        return this.groupLedgersService.findOne(id, req.user.userId);
    }

    @Post(':id/members')
    addMember(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string,
        @Body() data: { email: string }
    ) {
        return this.groupLedgersService.addMember(req.user.userId, id, data.email);
    }
}
