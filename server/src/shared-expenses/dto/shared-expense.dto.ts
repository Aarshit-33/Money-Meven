import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsOptional, IsString, Length, MaxLength, ValidateIf, ValidateNested } from 'class-validator';
import { IsAmount, IsAmountOrZero } from '../../common/money';
import { IsPastDate } from '../../common/past-date';
import { PageQueryDto } from '../../common/page-query.dto';

export class SplitDto {
    @IsString()
    userId: string;

    @IsAmountOrZero()
    amount: number;
}

const whenGiven = () => ValidateIf((_, value) => value !== undefined);

export class CreateSharedExpenseDto {
    @IsString()
    ledgerId: string;

    @IsAmount()
    amount: number;

    @IsString()
    @Length(1, 500)
    description: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    category?: string;

    /** When it was paid. Defaults to now. */
    @whenGiven()
    @IsPastDate()
    date?: Date;

    /** User who paid. Defaults to the person adding the expense. */
    @whenGiven()
    @IsString()
    payerId?: string;

    /** Your wallet that paid the bill. Its balance changes with the expense. Only allowed when you are the payer. */
    @whenGiven()
    @IsString()
    walletId?: string;

    /** Leave out to split equally between all members. */
    @whenGiven()
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(200)
    @ArrayUnique((s: SplitDto) => s?.userId, { message: 'Each member can only appear once in a split' })
    @ValidateNested({ each: true })
    @Type(() => SplitDto)
    splits?: SplitDto[];
}

export class SharedExpenseQueryDto extends PageQueryDto {
    @IsString()
    ledgerId: string;
}

export class UpdateSharedExpenseDto {
    @whenGiven()
    @IsPastDate()
    date?: Date;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    category?: string;

    @whenGiven()
    @IsAmount()
    amount?: number;

    @whenGiven()
    @IsString()
    @Length(1, 500)
    description?: string;

    @whenGiven()
    @IsString()
    payerId?: string;

    /** Leave out to keep the same wallet, or send null to stop paying from a wallet. */
    @IsOptional()
    @IsString()
    walletId?: string | null;

    /** If the amount is sent without splits, the expense is split equally again. */
    @whenGiven()
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(200)
    @ArrayUnique((s: SplitDto) => s?.userId, { message: 'Each member can only appear once in a split' })
    @ValidateNested({ each: true })
    @Type(() => SplitDto)
    splits?: SplitDto[];
}
