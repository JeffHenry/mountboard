import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseEnv } from './env';

const VALID = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
};

describe('parseEnv', () => {
  it('returns the variables when all required ones are valid', () => {
    const env = parseEnv({ ...VALID, RESEND_API_KEY: 're_123' });

    expect(env).toEqual({ ...VALID, RESEND_API_KEY: 're_123' });
  });

  it('allows the email key to be missing so local emails are only logged', () => {
    const env = parseEnv(VALID);

    expect(env.RESEND_API_KEY).toBeUndefined();
  });

  it('names a missing variable in the error', () => {
    const withoutServiceKey = Object.fromEntries(
      Object.entries(VALID).filter(([name]) => name !== 'SUPABASE_SERVICE_ROLE_KEY'),
    );

    expect(() => parseEnv(withoutServiceKey)).toThrow(
      'Missing or invalid environment variables: SUPABASE_SERVICE_ROLE_KEY. See .env.example.',
    );
  });

  it('treats an empty key, as copied from .env.example, as missing', () => {
    expect(() => parseEnv({ ...VALID, NEXT_PUBLIC_SUPABASE_ANON_KEY: '' })).toThrow(
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    );
  });

  it('rejects a database URL that is not Postgres', () => {
    expect(() => parseEnv({ ...VALID, DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      'DATABASE_URL',
    );
  });

  it('never puts variable values in the error message', () => {
    const secret = 'not-a-url-but-secret';

    expect(() => parseEnv({ ...VALID, DATABASE_URL: secret })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(secret) }),
    );
  });

  it('skips validation when SKIP_ENV_VALIDATION is true, filling gaps with empty strings', () => {
    const env = parseEnv({ SKIP_ENV_VALIDATION: 'true', DATABASE_URL: 'anything' });

    expect(env).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: '',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      DATABASE_URL: 'anything',
      RESEND_API_KEY: undefined,
    });
  });

  it('still validates when SKIP_ENV_VALIDATION is any other value', () => {
    expect(() => parseEnv({ SKIP_ENV_VALIDATION: 'false' })).toThrow(
      'Missing or invalid environment variables',
    );
  });
});

describe('getEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('parses process.env once and reuses the result', async () => {
    for (const [key, value] of Object.entries(VALID)) vi.stubEnv(key, value);
    const { getEnv } = await import('./env');

    const first = getEnv();
    vi.stubEnv('DATABASE_URL', 'postgresql://changed@127.0.0.1:1/x');
    const second = getEnv();

    expect(second).toBe(first);
    expect(second.DATABASE_URL).toBe(VALID.DATABASE_URL);
  });
});
