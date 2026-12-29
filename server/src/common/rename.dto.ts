import { IsString, Length } from 'class-validator';

/** The name is the only thing that can change. A new currency would turn ₹500 into $500. */
export class RenameDto {
    @IsString()
    @Length(1, 100)
    name: string;
}
