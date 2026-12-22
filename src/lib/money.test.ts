import { describe, expect, it } from 'vitest';

import { ValidationError } from './errors';
import {
  assertCents,
  formatCents,
  parseDollarsToCents,
  percentOfCents,
  subtractCents,
  sumCents,
} from './money';

const MAX = Number.MAX_SAFE_INTEGER;

describe('assertCents', () => {
  it.each([0, 1, -1, MAX, -MAX])('accepts %d cents', (value) => {
    expect(() => assertCents(value)).not.toThrow();
  });

  it.each([0.5, 1.01, Number.NaN, Number.POSITIVE_INFINITY, MAX + 1])(
    'rejects %d because it is not a safe whole number of cents',
    (value) => {
      expect(() => assertCents(value)).toThrow(ValidationError);
    },
  );

  it('names the field in the message', () => {
    expect(() => assertCents(1.5, 'Deposit')).toThrow('Deposit must be a whole number of cents.');
  });
});

describe('sumCents', () => {
  it('totals an empty list as zero', () => {
    expect(sumCents([])).toBe(0);
  });

  it('adds single cents exactly', () => {
    expect(sumCents([1, 1, 1])).toBe(3);
  });

  it('adds charges and refunds together', () => {
    expect(sumCents([45_000, -5_000, 1])).toBe(40_001);
  });

  it('reaches the largest safe amount exactly', () => {
    expect(sumCents([MAX - 1, 1])).toBe(MAX);
  });

  it('rejects a total too large to store safely', () => {
    expect(() => sumCents([MAX, 1])).toThrow('Total is too large.');
  });

  it('rejects a fractional amount in the list', () => {
    expect(() => sumCents([100, 0.5])).toThrow(ValidationError);
  });
});

describe('subtractCents', () => {
  it('returns the remaining balance', () => {
    expect(subtractCents(85_000, 25_000)).toBe(60_000);
  });

  it('goes negative when more was paid than owed', () => {
    expect(subtractCents(100, 101)).toBe(-1);
  });

  it('rejects a difference too large to store safely', () => {
    expect(() => subtractCents(MAX, -1)).toThrow('Difference is too large.');
  });

  it('rejects fractional input', () => {
    expect(() => subtractCents(1, 0.1)).toThrow(ValidationError);
  });
});

describe('percentOfCents', () => {
  it('takes a 50% deposit of an even amount exactly', () => {
    expect(percentOfCents(85_000, 50)).toBe(42_500);
  });

  it('rounds an exact half cent up', () => {
    expect(percentOfCents(1, 50)).toBe(1);
  });

  it('rounds below a half cent down', () => {
    expect(percentOfCents(1, 49)).toBe(0);
  });

  it('rounds a negative half cent away from zero', () => {
    expect(percentOfCents(-1, 50)).toBe(-1);
  });

  it('returns zero for 0% and the full amount for 100%', () => {
    expect(percentOfCents(12_345, 0)).toBe(0);
    expect(percentOfCents(12_345, 100)).toBe(12_345);
  });

  it('works on the largest safe amount without losing precision', () => {
    expect(percentOfCents(MAX, 100)).toBe(MAX);
    expect(percentOfCents(MAX, 50)).toBe(4_503_599_627_370_496);
  });

  it.each([-1, 101, 12.5, Number.NaN])('rejects %d as a percent', (percent) => {
    expect(() => percentOfCents(1_000, percent)).toThrow(
      'Percent must be a whole number from 0 to 100.',
    );
  });

  it('rejects a fractional amount', () => {
    expect(() => percentOfCents(10.5, 50)).toThrow(ValidationError);
  });
});

describe('formatCents', () => {
  it('formats zero', () => {
    expect(formatCents(0)).toBe('$0.00');
  });

  it('formats a single cent', () => {
    expect(formatCents(1)).toBe('$0.01');
  });

  it('formats thousands with separators', () => {
    expect(formatCents(123_456)).toBe('$1,234.56');
  });

  it('formats a negative balance', () => {
    expect(formatCents(-500)).toBe('-$5.00');
  });

  it('keeps every digit of the largest safe amount', () => {
    expect(formatCents(MAX)).toBe('$90,071,992,547,409.91');
  });

  it('uses the given currency and locale', () => {
    expect(formatCents(123_456, { currency: 'EUR', locale: 'de-DE' })).toBe('1.234,56\u00a0€');
  });

  it('rejects fractional cents', () => {
    expect(() => formatCents(1.5)).toThrow(ValidationError);
  });
});

describe('parseDollarsToCents', () => {
  it.each([
    ['0', 0],
    ['0.01', 1],
    ['12', 1_200],
    ['12.3', 1_230],
    ['12.34', 1_234],
    ['$12.34', 1_234],
    ['1,234.56', 123_456],
    ['  450.00  ', 45_000],
    ['-5', -500],
    ['-$5.25', -525],
    ['90071992547409.91', MAX],
  ])('parses %j as %d cents', (input, expected) => {
    expect(parseDollarsToCents(input)).toBe(expected);
  });

  it.each(['', 'abc', '1.234', '12.', '.5', '1,23', '12,34.00', '$-5', '1e3', '--5'])(
    'rejects %j',
    (input) => {
      expect(() => parseDollarsToCents(input)).toThrow('Enter an amount like 12.34.');
    },
  );

  it('rejects an amount too large to store safely', () => {
    expect(() => parseDollarsToCents('90071992547409.92')).toThrow('Amount is too large.');
  });
});
