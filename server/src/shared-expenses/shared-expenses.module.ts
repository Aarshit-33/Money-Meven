import { Module } from '@nestjs/common';
import { SharedExpensesService } from './shared-expenses.service';
import { SharedExpensesController } from './shared-expenses.controller';

@Module({
    providers: [SharedExpensesService],
    controllers: [SharedExpensesController],
})
export class SharedExpensesModule { }
