import { TransactionType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { IsAmount } from '../../common/money';
import { IsPastDate } from '../../common/past-date';

/** Fields may be left out, but walletId, type, amount and date can't be set to null. */
const whenGiven = () => ValidateIf((_, value) => value !== undefined);

export class CreateTransactionDto {
    @IsString()
    walletId: string;

    @IsEnum(TransactionType)
    type: TransactionType;

    @IsAmount()
    amount: number;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    category?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    description?: string;

    /** When it happened. Defaults to now. */
    @whenGiven()
    @IsPastDate()
    date?: Date;
}

export class UpdateTransactionDto {
    @whenGiven()
    @IsString()
    walletId?: string;

    @whenGiven()
    @IsEnum(TransactionType)
    type?: TransactionType;

    @whenGiven()
    @IsAmount()
    amount?: number;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    category?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    description?: string;

    @whenGiven()
    @IsPastDate()
    date?: Date;
}
