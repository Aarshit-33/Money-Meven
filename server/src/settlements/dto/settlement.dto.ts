import { SettlementStatus } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, ValidateIf } from 'class-validator';
import { PageQueryDto } from '../../common/page-query.dto';
import { IsAmount } from '../../common/money';

export class CreateSettlementDto {
    @IsString()
    ledgerId: string;

    /** Group member id (not user id) of the person being paid. */
    @IsString()
    payeeId: string;

    @IsAmount()
    amount: number;

    /** The payer's own wallet. It is charged when the payee approves. */
    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    walletId?: string;
}

export class UpdateSettlementDto {
    @IsIn(['APPROVED', 'REJECTED'])
    status: 'APPROVED' | 'REJECTED';

    /** The payee's own wallet that receives the money. Only when approving. */
    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    walletId?: string;
}

export class SettlementQueryDto extends PageQueryDto {
    /** Only this group. Without it, the settlements you paid or received in every group. */
    @IsOptional()
    @IsString()
    ledgerId?: string;

    @IsOptional()
    @IsEnum(SettlementStatus)
    status?: SettlementStatus;
}
