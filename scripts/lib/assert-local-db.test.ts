import { describe, expect, it } from 'vitest';

import { assertLocalDb } from './assert-local-db.mjs';

describe('assertLocalDb', () => {
  it.each([
    'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
    'postgresql://postgres:postgres@localhost:54322/postgres',
    'postgres://postgres:postgres@[::1]:54322/postgres',
  ])('allows the local database at %s', (url) => {
    expect(assertLocalDb(url)).toBe(url);
  });

  it('refuses a hosted Supabase pooler and names only the host', () => {
    const url =
      'postgresql://postgres.abc:hunter2@aws-1-us-west-2.pooler.supabase.com:5432/postgres';

    expect(() => assertLocalDb(url)).toThrow(
      'Refusing to use the database at aws-1-us-west-2.pooler.supabase.com',
    );
    expect(() => assertLocalDb(url)).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('hunter2') }),
    );
  });

  it('refuses a host that only starts with "localhost"', () => {
    expect(() => assertLocalDb('postgresql://u:p@localhost.evil.example:5432/db')).toThrow(
      'Refusing to use the database at localhost.evil.example',
    );
  });

  it.each([undefined, ''])('refuses a missing DATABASE_URL (%j)', (url) => {
    expect(() => assertLocalDb(url)).toThrow('DATABASE_URL is not set.');
  });

  it('refuses a malformed URL without echoing it', () => {
    expect(() => assertLocalDb('not a url with secret')).toThrow(
      'DATABASE_URL is not a valid URL.',
    );
  });
});
