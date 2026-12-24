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
  it('accepts all required session, client, federation, and security policy columns', () => {
    expect(() =>
      assertPostgresSchemaColumns([
        { table_name: 'auth_sessions', column_name: 'last_activity_at' },
        { table_name: 'auth_sessions', column_name: 'step_up_verified_at' },
        { table_name: 'application_clients', column_name: 'consent_policy' },
        { table_name: 'application_clients', column_name: 'grant_types_json' },
        {
          table_name: 'application_clients',
          column_name: 'post_logout_redirect_uris_json',
        },
        { table_name: 'federation_oauth_states', column_name: 'session_id' },
        {
          table_name: 'security_policies',
          column_name: 'session_absolute_ttl_ms',
        },
        {
          table_name: 'security_policies',
          column_name: 'session_idle_timeout_ms',
        },
        {
          table_name: 'security_policies',
          column_name: 'max_concurrent_sessions',
        },
        { table_name: 'security_policies', column_name: 'step_up_ttl_ms' },
        { table_name: 'security_policies', column_name: 'password_min_length' },
        {
          table_name: 'security_policies',
          column_name: 'password_require_uppercase',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_require_lowercase',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_require_number',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_require_symbol',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_min_unique_chars',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_max_consecutive_chars',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_disallow_user_info',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_disallow_common',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_max_age_days',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_min_age_hours',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_history_count',
        },
        {
          table_name: 'security_policies',
          column_name: 'password_reset_ttl_ms',
        },
        {
          table_name: 'security_policies',
          column_name: 'email_verification_ttl_ms',
        },
      ]),
    ).not.toThrow();
  });

  it('rejects an old schema missing required columns', () => {
    expect(() => assertPostgresSchemaColumns([])).toThrow(
      'Missing columns: auth_sessions.last_activity_at, auth_sessions.step_up_verified_at, application_clients.consent_policy',
    );
  });
});
