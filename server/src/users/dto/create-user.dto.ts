import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateUserDto {
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
    @IsEmail({}, { message: 'Enter a valid email address' })
    @MaxLength(254)
    email: string;

    @Transform(trim)
    @Matches(/^[A-Za-z0-9_.-]{3,30}$/, {
        message: 'Username must be 3 to 30 letters, numbers, dots, dashes or underscores',
    })
    username: string;

    // bcrypt ignores everything after 72 characters.
    @IsString()
    @Length(8, 72, { message: 'Password must be 8 to 72 characters' })
    password: string;

    @IsOptional()
    @Transform(trim)
    @IsString()
    @Length(1, 100, { message: 'Name must be 1 to 100 characters' })
    name?: string;
}
