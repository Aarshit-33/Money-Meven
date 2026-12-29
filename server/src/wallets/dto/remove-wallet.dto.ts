import { IsOptional, IsString } from 'class-validator';

export class RemoveWalletQueryDto {
    /** Your other wallet that takes over the balance. Needed only when the balance is not zero. */
    @IsOptional()
    @IsString()
    moveTo?: string;
}
