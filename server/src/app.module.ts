import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/validate-env';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { PrismaModule } from './prisma/prisma.module';
import { WalletsModule } from './wallets/wallets.module';
import { TransactionsModule } from './transactions/transactions.module';
import { GroupLedgersModule } from './group-ledgers/group-ledgers.module';
import { SharedExpensesModule } from './shared-expenses/shared-expenses.module';
import { SettlementsModule } from './settlements/settlements.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    // Used by login, sign-up and change password: attempts per minute from one address.
    ThrottlerModule.forRootAsync({
      useFactory: () => ({
        throttlers: [{ ttl: 60_000, limit: Number(process.env.AUTH_ATTEMPTS_PER_MINUTE ?? 10) }],
        errorMessage: 'Too many attempts. Wait a minute and try again.',
      }),
    }),
    AuthModule,
    UsersModule,
    PrismaModule,
    WalletsModule,
    TransactionsModule,
    GroupLedgersModule,
    SharedExpensesModule,
    SettlementsModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
