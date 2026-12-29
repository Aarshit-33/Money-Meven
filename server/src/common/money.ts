import { applyDecorators } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IsNumber, Max, Min } from 'class-validator';

export const MAX_AMOUNT = 9_999_999_999.99;

/** Request field that must be an amount above zero with at most 2 decimals. */
export function IsAmount() {
    return applyDecorators(IsNumber({ maxDecimalPlaces: 2 }), Min(0.01), Max(MAX_AMOUNT));
}

/** Like IsAmount, but zero is allowed (someone can owe nothing on a bill). */
export function IsAmountOrZero() {
    return applyDecorators(IsNumber({ maxDecimalPlaces: 2 }), Min(0), Max(MAX_AMOUNT));
}

/** Money is added up in whole cents (or paise), so no rounding error can build up. */
export function toCents(amount: Prisma.Decimal | number | string): number {
    return new Prisma.Decimal(amount).mul(100).toDecimalPlaces(0).toNumber();
}

export function fromCents(cents: number): Prisma.Decimal {
    return new Prisma.Decimal(cents).div(100);
}

/** Splits a total into equal shares that always add up to it: 100.00 / 3 = 33.34, 33.33, 33.33. */
export function splitEqually(totalCents: number, people: number): number[] {
    const share = Math.floor(totalCents / people);
    const leftover = totalCents % people;
    return Array.from({ length: people }, (_, i) => (i < leftover ? share + 1 : share));
}
