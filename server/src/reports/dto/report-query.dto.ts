import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsTimeZone, Matches, Max, Min } from 'class-validator';

export class ReportQueryDto {
    /** How many months to include, counting the current one. */
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(24)
    months: number = 6;

    /** The user's time zone, such as Asia/Kolkata. Decides which month a late-night expense belongs to. */
    @IsOptional()
    @IsTimeZone()
    timezone: string = 'UTC';

    /** Only wallets in this currency are counted, because different currencies can't be added together. */
    @IsOptional()
    @Matches(/^[A-Z]{3}$/, { message: 'Currency must be a 3-letter code such as INR' })
    currency: string = 'INR';
}
