import { INestApplication, ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { PrismaExceptionFilter } from './common/prisma-exception.filter';

/** Settings shared by the real server and the end-to-end tests. */
export function configureApp(app: INestApplication) {
    // The app and the API share one address, so everything under /api belongs to the server.
    app.setGlobalPrefix('api');
    if (process.env.VERCEL || process.env.BEHIND_PROXY) {
        // Requests arrive through Vercel or nginx, which put the visitor's address in a header that visitors can't fake.
        // Without this, all visitors would share one limit of login attempts.
        (app as NestExpressApplication).set('trust proxy', 1);
    }
    app.use(helmet());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new PrismaExceptionFilter(app.get(HttpAdapterHost).httpAdapter));
}
