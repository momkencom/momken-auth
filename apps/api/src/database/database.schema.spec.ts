import { describe, expect, it } from 'vitest';
import {
  assertPostgresSchema,
  assertPostgresSchemaColumns,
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

describe('assertPostgresSchemaColumns', () => {
  it('accepts the required session activity column', () => {
    expect(() =>
      assertPostgresSchemaColumns([
        { table_name: 'auth_sessions', column_name: 'last_activity_at' },
      ]),
    ).not.toThrow();
  });

  it('rejects an old schema that cannot enforce idle session expiration', () => {
    expect(() => assertPostgresSchemaColumns([])).toThrow(
      'Missing columns: auth_sessions.last_activity_at',
    );
  });
});
