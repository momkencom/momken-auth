import { describe, expect, it } from 'vitest';
import {
  assertPostgresSchema,
  POSTGRES_REQUIRED_TABLES,
} from './database.schema.js';

describe('assertPostgresSchema', () => {
  it('accepts a PostgreSQL schema containing every required Momken Auth table', () => {
    expect(() => assertPostgresSchema(POSTGRES_REQUIRED_TABLES)).not.toThrow();
  });

  it('rejects an unmigrated or partially migrated PostgreSQL database with missing table names', () => {
    expect(() => assertPostgresSchema(['principals', 'credentials'])).toThrow(
      'Missing tables: application_clients, audit_events, auth_sessions',
    );
  });
});
