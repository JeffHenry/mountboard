import { describe, expect, it } from 'vitest';

import { DomainError, ValidationError } from './errors';

describe('domain errors', () => {
  it('names a validation error after its class so logs show what kind it was', () => {
    const error = new ValidationError('Enter an amount');

    expect(error.name).toBe('ValidationError');
    expect(error.message).toBe('Enter an amount');
  });

  it('treats a validation error as a domain error so actions can catch both together', () => {
    const error = new ValidationError('Enter an amount');

    expect(error).toBeInstanceOf(DomainError);
    expect(error).toBeInstanceOf(Error);
  });

  it('keeps the underlying cause for debugging', () => {
    const cause = new Error('driver failure');

    const error = new DomainError('Could not save', { cause });

    expect(error.cause).toBe(cause);
  });
});
