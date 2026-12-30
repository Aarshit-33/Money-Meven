import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request, HttpCode } from '@nestjs/common';
import { GroupLedgersService } from './group-ledgers.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AddMemberDto, CreateGroupLedgerDto } from './dto/group-ledger.dto';
import { RenameDto } from '../common/rename.dto';
import { Request as ExpressRequest } from 'express';

@UseGuards(JwtAuthGuard)
@Controller('group-ledgers')
export class GroupLedgersController {
    constructor(private readonly groupLedgersService: GroupLedgersService) { }

    @Post()
    create(@Request() req: ExpressRequest & { user: { userId: string } }, @Body() data: CreateGroupLedgerDto) {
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

    @Patch(':id')
    rename(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string, @Body() data: RenameDto) {
        return this.groupLedgersService.rename(req.user.userId, id, data.name);
    }

    @Delete(':id')
    remove(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string) {
        return this.groupLedgersService.remove(req.user.userId, id);
    }

    @Post(':id/reopen')
    @HttpCode(200)
    reopen(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string) {
        return this.groupLedgersService.reopen(req.user.userId, id);
    }

    @Post(':id/members')
    addMember(
        @Request() req: ExpressRequest & { user: { userId: string } },
        @Param('id') id: string,
        @Body() data: AddMemberDto
    ) {
        return this.groupLedgersService.addMember(req.user.userId, id, data.email);
    }

    /** With your own member id, you leave the group. */
    @Delete(':id/members/:memberId')
    @HttpCode(204)
    removeMember(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string, @Param('memberId') memberId: string) {
        return this.groupLedgersService.removeMember(req.user.userId, id, memberId);
    }

    @Post(':id/members/:memberId/make-admin')
    @HttpCode(204)
    makeAdmin(@Request() req: ExpressRequest & { user: { userId: string } }, @Param('id') id: string, @Param('memberId') memberId: string) {
        return this.groupLedgersService.makeAdmin(req.user.userId, id, memberId);
    }
}
