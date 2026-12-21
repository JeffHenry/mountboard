import { createClient } from '@supabase/supabase-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';

// ADR 0002: RLS is enabled on every public table with no policies for the browser's roles, so
// Supabase's public API (reachable with the anon key) can read nothing. App code reaches the
// database through Drizzle instead.

const BROWSER_ROLES = ['anon', 'authenticated', 'public'];

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See .env.example.`);
  return value;
}

const sql = postgres(requireEnv('DATABASE_URL'), { max: 1, onnotice: () => {} });

afterAll(async () => {
  await sql.end();
});

async function publicTables(): Promise<{ name: string; rlsEnabled: boolean }[]> {
  return sql<{ name: string; rlsEnabled: boolean }[]>`
    select tablename as name, rowsecurity as "rlsEnabled"
    from pg_tables
    where schemaname = 'public'
    order by tablename
  `;
}

describe('RLS lockdown of the public API', () => {
  it('enables row level security on every public table', async () => {
    const tables = await publicTables();

    const withoutRls = tables.filter((table) => !table.rlsEnabled).map((table) => table.name);

    expect(withoutRls).toEqual([]);
  });

  it('has no policy that grants access to anon, authenticated or public', async () => {
    const policies = await sql<{ table: string; policy: string }[]>`
      select tablename as table, policyname as policy
      from pg_policies
      where schemaname = 'public' and roles && ${sql.array(BROWSER_ROLES)}::name[]
    `;

    expect(policies).toEqual([]);
  });

  it('returns no rows to the anon key from any public table', async () => {
    const anon = createClient(
      requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
      requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
      { auth: { persistSession: false } },
    );
    const tables = await publicTables();

    const visible: string[] = [];
    for (const table of tables) {
      const { data } = await anon.from(table.name).select('*').limit(1);
      if (data && data.length > 0) visible.push(table.name);
    }

    expect(visible).toEqual([]);
  });
});
