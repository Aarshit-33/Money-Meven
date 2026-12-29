import { ArgumentsHost, Catch, ConflictException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '@prisma/client';

/** Two identical requests at once can both pass a "does it exist?" check. The database rejects the second; report it as 409, not 500. */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
    catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
        const isDuplicate = error.code === 'P2002';
        super.catch(isDuplicate ? new ConflictException('This already exists') : error, host);
    }
}
