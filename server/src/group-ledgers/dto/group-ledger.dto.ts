import { LedgerType } from '@prisma/client';
import { IsEmail, IsEnum, IsOptional, IsString, Length, Matches } from 'class-validator';

export class CreateGroupLedgerDto {
    @IsString()
    @Length(1, 100)
    name: string;

    @IsEnum(LedgerType)
    type: LedgerType;

    @IsOptional()
    @Matches(/^[A-Z]{3}$/, { message: 'Currency must be a 3-letter code such as INR' })
    currency?: string;
}

export class AddMemberDto {
    @IsEmail({}, { message: 'Enter a valid email address' })
    email: string;
}
