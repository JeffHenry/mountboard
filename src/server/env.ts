import 'server-only';

import { z } from 'zod';

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // Empty locally: emails are logged instead of sent.
  RESEND_API_KEY: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates environment variables. Throws with the names (never the values) of any that are
 * missing or invalid. With SKIP_ENV_VALIDATION=true, as CI builds run without secrets, it returns
 * whatever is set and empty strings for the rest.
 */
export function parseEnv(source: Readonly<Record<string, string | undefined>>): Env {
  if (source.SKIP_ENV_VALIDATION === 'true') {
    return {
      NEXT_PUBLIC_SUPABASE_URL: source.NEXT_PUBLIC_SUPABASE_URL ?? '',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: source.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
      SUPABASE_SERVICE_ROLE_KEY: source.SUPABASE_SERVICE_ROLE_KEY ?? '',
      DATABASE_URL: source.DATABASE_URL ?? '',
      RESEND_API_KEY: source.RESEND_API_KEY,
    };
  }

  const result = envSchema.safeParse(source);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(
      `Missing or invalid environment variables: ${names.join(', ')}. See .env.example.`,
    );
  }
  return result.data;
}

let cachedEnv: Env | undefined;

/** The validated environment, parsed once per server process. */
export function getEnv(): Env {
  cachedEnv ??= parseEnv(process.env);
  return cachedEnv;
}
