import { ValidationError } from '@/lib/errors';

/**
 * Money is always a whole number of cents in a `number` (named `*Cents`). Math runs on BigInt
 * so intermediate values never lose precision, and every result is checked to still fit in a
 * safe integer.
 */

const CENTS_PER_DOLLAR = 100n;

/** Matches `12`, `12.3`, `12.34`, `1,234.56`, with an optional leading `-` and `$`. */
const DOLLARS_PATTERN = /^(-)?\$?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/;

export type FormatCentsOptions = {
  currency?: string;
  locale?: string;
};

/** Throws a ValidationError unless `value` is a whole number of cents in the safe integer range. */
export function assertCents(value: number, label = 'Amount'): void {
  if (!Number.isSafeInteger(value)) {
    throw new ValidationError(`${label} must be a whole number of cents.`);
  }
}

/** Adds any number of amounts. An empty list totals 0. */
export function sumCents(amountsCents: readonly number[]): number {
  let total = 0n;
  for (const amount of amountsCents) {
    assertCents(amount);
    total += BigInt(amount);
  }
  return toSafeCents(total, 'Total');
}

/** Returns `aCents - bCents`, which may be negative. */
export function subtractCents(aCents: number, bCents: number): number {
  assertCents(aCents);
  assertCents(bCents);
  return toSafeCents(BigInt(aCents) - BigInt(bCents), 'Difference');
}

/**
 * Returns `percent`% of an amount, rounded half away from zero to the nearest cent.
 * `percent` is a whole number from 0 to 100, as shops set deposit percentages.
 */
export function percentOfCents(amountCents: number, percent: number): number {
  assertCents(amountCents);
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new ValidationError('Percent must be a whole number from 0 to 100.');
  }
  return toSafeCents(
    divideRoundingHalfAwayFromZero(BigInt(amountCents) * BigInt(percent), 100n),
    'Result',
  );
}

/** Formats cents for display, e.g. `123456` → `$1,234.56`. Never goes through a float. */
export function formatCents(
  amountCents: number,
  { currency = 'USD', locale = 'en-US' }: FormatCentsOptions = {},
): string {
  assertCents(amountCents);
  const absolute = BigInt(Math.abs(amountCents));
  const sign = amountCents < 0 ? '-' : '';
  const whole = absolute / CENTS_PER_DOLLAR;
  const fraction = (absolute % CENTS_PER_DOLLAR).toString().padStart(2, '0');
  // Intl formats a decimal string exactly, so large amounts keep every digit.
  const decimal = `${sign}${whole}.${fraction}` as Intl.StringNumericLiteral;
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(decimal);
}

/** Parses what a user types into a money field, e.g. `"1,234.5"` → `123450`. */
export function parseDollarsToCents(input: string): number {
  const match = DOLLARS_PATTERN.exec(input.trim());
  if (!match) {
    throw new ValidationError('Enter an amount like 12.34.');
  }
  const negative = match[1] === '-';
  const whole = (match[2] ?? '').replaceAll(',', '');
  const fraction = (match[3] ?? '').padEnd(2, '0');
  const cents = BigInt(whole) * CENTS_PER_DOLLAR + BigInt(fraction);
  return toSafeCents(negative ? -cents : cents, 'Amount');
}

function toSafeCents(value: bigint, label: string): number {
  const cents = Number(value);
  if (!Number.isSafeInteger(cents)) {
    throw new ValidationError(`${label} is too large.`);
  }
  return cents;
}

/** Integer division of `numerator` by a positive `denominator`, rounding .5 away from zero. */
function divideRoundingHalfAwayFromZero(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  const doubledRemainder = (remainder < 0n ? -remainder : remainder) * 2n;
  if (doubledRemainder < denominator) {
    return quotient;
  }
  return numerator < 0n ? quotient - 1n : quotient + 1n;
}
