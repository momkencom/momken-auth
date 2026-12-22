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
  it('accepts the required session activity, consent policy, grant types, and logout URI columns', () => {
    expect(() =>
      assertPostgresSchemaColumns([
        { table_name: 'auth_sessions', column_name: 'last_activity_at' },
        { table_name: 'application_clients', column_name: 'consent_policy' },
        { table_name: 'application_clients', column_name: 'grant_types_json' },
        {
          table_name: 'application_clients',
          column_name: 'post_logout_redirect_uris_json',
        },
      ]),
    ).not.toThrow();
  });

  it('rejects an old schema missing required columns', () => {
    expect(() => assertPostgresSchemaColumns([])).toThrow(
      'Missing columns: auth_sessions.last_activity_at, application_clients.consent_policy, application_clients.grant_types_json, application_clients.post_logout_redirect_uris_json',
    );
  });
});
