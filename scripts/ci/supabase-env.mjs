// Prints env assignments for $GITHUB_ENV from the local Supabase stack started by `supabase start`.
// Used only in CI. Keep the names on the left in sync with src/server/env.ts and .env.example.
import { execFileSync } from 'node:child_process';

const raw = execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8' });

const status = Object.fromEntries(
  raw
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map(([, key, value]) => [key, value]),
);

// Newer CLI versions name the keys PUBLISHABLE_KEY / SECRET_KEY; older ones ANON_KEY / SERVICE_ROLE_KEY.
const pick = (...keys) => keys.map((k) => status[k]).find(Boolean);

const env = {
  NEXT_PUBLIC_SUPABASE_URL: pick('API_URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: pick('PUBLISHABLE_KEY', 'ANON_KEY'),
  SUPABASE_SERVICE_ROLE_KEY: pick('SECRET_KEY', 'SERVICE_ROLE_KEY'),
  DATABASE_URL: pick('DB_URL'),
};

const missing = Object.entries(env)
  .filter(([, v]) => !v)
  .map(([k]) => k);
if (missing.length) {
  console.error(`supabase status did not provide: ${missing.join(', ')}`);
  process.exit(1);
}

for (const [key, value] of Object.entries(env)) {
  console.log(`${key}=${value}`);
}
