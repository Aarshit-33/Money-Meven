import { TransactionType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PageQueryDto } from '../../common/page-query.dto';

/** Filters and paging for the transaction list. */
export class TransactionQueryDto extends PageQueryDto {
    @IsOptional()
    @IsString()
    walletId?: string;

    @IsOptional()
    @IsEnum(TransactionType)
    type?: TransactionType;

    /** Finds text in the description or category, in upper or lower case. */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    search?: string;
}
