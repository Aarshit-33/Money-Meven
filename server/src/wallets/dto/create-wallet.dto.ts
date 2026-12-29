import { WalletType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Length, Matches } from 'class-validator';

// There is no balance here on purpose: it only changes through transactions.
export class CreateWalletDto {
    @IsString()
    @Length(1, 100)
    name: string;

    @IsEnum(WalletType)
    type: WalletType;

    @IsOptional()
    @Matches(/^[A-Z]{3}$/, { message: 'Currency must be a 3-letter code such as INR' })
    currency?: string;
}
