import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsDate, MaxDate, MinDate } from 'class-validator';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Request field for the day something happened. The app doesn't offer days after today.
 * One extra day is allowed here, for phones whose clock runs ahead.
 */
export function IsPastDate() {
    return applyDecorators(
        Type(() => Date),
        IsDate({ message: 'Enter a valid date' }),
        MinDate(new Date('2000-01-01T00:00:00Z'), { message: 'The date must be after 1 January 2000' }),
        MaxDate(() => new Date(Date.now() + DAY), { message: "The date can't be in the future" }),
    );
}
