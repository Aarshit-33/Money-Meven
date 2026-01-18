import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { PrismaModule } from './prisma/prisma.module';
import { WalletsModule } from './wallets/wallets.module';
import { TransactionsModule } from './transactions/transactions.module';
import { GroupLedgersModule } from './group-ledgers/group-ledgers.module';
import { SharedExpensesModule } from './shared-expenses/shared-expenses.module';
import { SettlementsModule } from './settlements/settlements.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    UsersModule,
    PrismaModule,
    WalletsModule,
    TransactionsModule,
    GroupLedgersModule,
    SharedExpensesModule,
    SettlementsModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
