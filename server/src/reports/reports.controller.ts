import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { Request as ExpressRequest } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReportQueryDto } from './dto/report-query.dto';
import { ReportsService } from './reports.service';

@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
    constructor(private readonly service: ReportsService) { }

    @Get('summary')
    summary(@Request() req: ExpressRequest & { user: { userId: string } }, @Query() query: ReportQueryDto) {
        return this.service.summary(req.user.userId, query);
    }
}
