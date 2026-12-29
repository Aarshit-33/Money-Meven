import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class UpdateProfileDto {
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
    @IsString()
    @Length(1, 100, { message: 'Name must be 1 to 100 characters' })
    name: string;
}

export class ChangePasswordDto {
    @IsString()
    currentPassword: string;

    @IsString()
    @Length(8, 72, { message: 'Password must be 8 to 72 characters' })
    newPassword: string;
}
