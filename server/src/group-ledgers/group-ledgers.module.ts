import { Module } from '@nestjs/common';
import { GroupLedgersService } from './group-ledgers.service';
import { GroupLedgersController } from './group-ledgers.controller';
import { UsersModule } from '../users/users.module';

@Module({
    imports: [UsersModule],
    providers: [GroupLedgersService],
    controllers: [GroupLedgersController],
})
export class GroupLedgersModule { }
