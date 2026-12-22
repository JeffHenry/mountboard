import { assertLocalDb } from '../../scripts/lib/assert-local-db.mjs';

// Integration tests create and delete data. Stop before any test runs if DATABASE_URL isn't local.
export default function setup(): void {
  assertLocalDb(process.env.DATABASE_URL);
}
