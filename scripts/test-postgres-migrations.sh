#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ "${1:-}" != "--inside-pg-virtualenv" ]]; then
  if ! command -v pg_virtualenv >/dev/null 2>&1; then
    echo "pg_virtualenv is required for the isolated PostgreSQL migration test." >&2
    exit 2
  fi
  exec pg_virtualenv -v 17 -o unix_socket_directories=/tmp bash "$0" --inside-pg-virtualenv
fi

cd "$ROOT_DIR"

# Test the official Drizzle migration runner on a clean PostgreSQL database.
createdb momken_auth_runner
export NODE_ENV=production
export DATABASE_URL="postgresql://${PGUSER}@/momken_auth_runner?host=/tmp&port=${PGPORT}"
npm run db:migrate --workspace=apps/api

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
  app_tables integer;
  qr_columns integer;
  session_activity_columns integer;
  foreign_keys integer;
  migration_rows integer;
BEGIN
  SELECT count(*) INTO app_tables
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
  IF app_tables <> 22 THEN
    RAISE EXCEPTION 'Expected 22 application tables after migration, found %', app_tables;
  END IF;

  SELECT count(*) INTO qr_columns
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'qr_login_sessions';
  SELECT count(*) INTO session_activity_columns
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'auth_sessions' AND column_name = 'last_activity_at';
  IF session_activity_columns <> 1 THEN
    RAISE EXCEPTION 'Missing auth_sessions.last_activity_at idle-timeout column';
  END IF;

  IF (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'mfa_login_challenges' AND column_name = 'attempt_count') <> 1 THEN
    RAISE EXCEPTION 'Missing MFA challenge attempt counter';
  END IF;
  IF to_regclass('public.auth_login_contexts') IS NULL THEN
    RAISE EXCEPTION 'Missing keyed login-context signal table';
  END IF;

  IF qr_columns <> 9 THEN
    RAISE EXCEPTION 'Expected 9 QR login columns, found %', qr_columns;
  END IF;

  SELECT count(*) INTO foreign_keys
  FROM information_schema.table_constraints
  WHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY';
  IF foreign_keys <> 20 THEN
    RAISE EXCEPTION 'Expected 20 foreign keys, found %', foreign_keys;
  END IF;

  IF to_regclass('public.signing_keys_single_active') IS NULL THEN
    RAISE EXCEPTION 'Missing single-active signing-key index';
  END IF;
  IF to_regclass('public.passkey_credentials_principal_id_idx') IS NULL THEN
    RAISE EXCEPTION 'Missing passkey principal lookup index';
  END IF;
  IF to_regclass('public.password_history') IS NULL OR to_regclass('public.password_history_principal_created_idx') IS NULL THEN
    RAISE EXCEPTION 'Missing password history table or lookup index';
  END IF;

  SELECT count(*) INTO migration_rows FROM drizzle.__drizzle_migrations;
  IF migration_rows <> 14 THEN
    RAISE EXCEPTION 'Expected 14 Drizzle migration records, found %', migration_rows;
  END IF;

  IF (SELECT data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'principals' AND column_name = 'created_at') <> 'bigint' THEN
    RAISE EXCEPTION 'principals.created_at must be bigint epoch milliseconds';
  END IF;
END $$;

-- Exercise the same atomic upsert semantics used by DatabaseThrottlerStorage.
DO $$
DECLARE
  now_ms bigint := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;
  hit_count bigint;
  block_until bigint;
  request_number integer;
BEGIN
  FOR request_number IN 1..3 LOOP
    INSERT INTO rate_limit_buckets (bucket_key, total_hits, expires_at, blocked_until)
    VALUES ('postgres-throttler-probe', 1, now_ms + 60000, 0)
    ON CONFLICT (bucket_key) DO UPDATE SET
      total_hits = CASE WHEN rate_limit_buckets.expires_at <= now_ms THEN 1 ELSE rate_limit_buckets.total_hits + 1 END,
      expires_at = CASE WHEN rate_limit_buckets.expires_at <= now_ms THEN now_ms + 60000 ELSE rate_limit_buckets.expires_at END,
      blocked_until = CASE
        WHEN rate_limit_buckets.blocked_until > now_ms THEN rate_limit_buckets.blocked_until
        WHEN (CASE WHEN rate_limit_buckets.expires_at <= now_ms THEN 1 ELSE rate_limit_buckets.total_hits + 1 END) > 2 THEN now_ms + 60000
        ELSE 0
      END;
  END LOOP;
  SELECT total_hits, blocked_until INTO hit_count, block_until
  FROM rate_limit_buckets WHERE bucket_key = 'postgres-throttler-probe';
  IF hit_count <> 3 OR block_until <= now_ms THEN
    RAISE EXCEPTION 'PostgreSQL atomic throttler upsert failed: hits %, blocked_until %', hit_count, block_until;
  END IF;
END $$;
SQL

# Verify the timestamp-to-epoch conversion preserves existing rows when upgrading.
createdb momken_auth_upgrade
export DATABASE_URL="postgresql://${PGUSER}@/momken_auth_upgrade?host=/tmp&port=${PGPORT}"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/drizzle/postgres/0000_flimsy_thunderbolt.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO principals (id, subject, status, created_at, updated_at)
VALUES ('migration-principal', 'migration-principal', 'active',
        TIMESTAMPTZ '2025-01-02 03:04:05+00', TIMESTAMPTZ '2025-01-02 03:04:05+00');
INSERT INTO application_clients (id, client_id, name, client_type, enabled, created_at)
VALUES ('migration-client', 'migration-client', 'Migration test', 'public', true,
        TIMESTAMPTZ '2025-01-02 03:04:05+00');
INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at)
VALUES ('migration-credential', 'migration-principal', 'password', 'hash',
        TIMESTAMPTZ '2025-01-02 03:04:05+00', TIMESTAMPTZ '2025-01-02 03:04:05+00');
INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at)
VALUES ('migration-email', 'migration-principal', 'migration@example.test', 'migration@example.test',
        TIMESTAMPTZ '2025-01-02 03:04:05+00', TIMESTAMPTZ '2025-01-02 03:04:05+00');
INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, occurred_at)
VALUES ('migration-audit', 'migration-principal', 'migration.test', 'success',
        TIMESTAMPTZ '2025-01-02 03:04:05+00');
SQL
for migration in apps/api/drizzle/postgres/000{1,2,3,4,5,6,7,8}_*.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$migration"
done

# Existing sessions are safely forced to reauthenticate when the idle timestamp is introduced.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO auth_sessions (id, principal_id, token_hash, expires_at, revoked_at, created_at)
VALUES ('migration-session', 'migration-principal', 'migration-session-hash', 1735788045000, NULL, 1735787045000);
SQL
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/drizzle/postgres/0009_peaceful_sharon_ventura.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/drizzle/postgres/0015_password_history.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/drizzle/postgres/0016_mfa_challenge_attempt_limit.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/drizzle/postgres/0017_login_context_risk_signals.sql

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
  expected_epoch bigint := 1735787045000;
BEGIN
  IF (SELECT created_at FROM principals WHERE id = 'migration-principal') <> expected_epoch THEN
    RAISE EXCEPTION 'Principal timestamp conversion lost precision or changed value';
  END IF;
  IF (SELECT created_at FROM application_clients WHERE id = 'migration-client') <> expected_epoch THEN
    RAISE EXCEPTION 'Client timestamp conversion lost precision or changed value';
  END IF;
  IF (SELECT created_at FROM credentials WHERE id = 'migration-credential') <> expected_epoch THEN
    RAISE EXCEPTION 'Credential creation timestamp conversion lost precision or changed value';
  END IF;
  IF (SELECT updated_at FROM credentials WHERE id = 'migration-credential') <> expected_epoch THEN
    RAISE EXCEPTION 'Credential update timestamp conversion lost precision or changed value';
  END IF;
  IF (SELECT updated_at FROM principals WHERE id = 'migration-principal') <> expected_epoch THEN
    RAISE EXCEPTION 'Principal update timestamp conversion lost precision or changed value';
  END IF;
  IF (SELECT created_at FROM email_addresses WHERE id = 'migration-email') <> expected_epoch THEN
    RAISE EXCEPTION 'Email creation timestamp conversion lost precision or changed value';
  END IF;
  IF (SELECT verified_at FROM email_addresses WHERE id = 'migration-email') <> expected_epoch THEN
    RAISE EXCEPTION 'Email verification timestamp conversion lost precision or changed value';
  END IF;
  IF (SELECT occurred_at FROM audit_events WHERE id = 'migration-audit') <> expected_epoch THEN
    RAISE EXCEPTION 'Audit timestamp conversion lost precision or changed value';
  END IF;
  IF (SELECT last_activity_at FROM auth_sessions WHERE id = 'migration-session') <> 0 THEN
    RAISE EXCEPTION 'Existing sessions must require reauthentication after idle-timeout migration';
  END IF;
  IF to_regclass('public.passkey_credentials') IS NULL OR to_regclass('public.passkey_challenges') IS NULL THEN
    RAISE EXCEPTION 'Passkey tables missing after additive upgrade migrations';
  END IF;
  IF to_regclass('public.password_history') IS NULL THEN
    RAISE EXCEPTION 'Password history table missing after upgrade migration';
  END IF;
  IF (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'mfa_login_challenges' AND column_name = 'attempt_count') <> 1 THEN
    RAISE EXCEPTION 'MFA challenge attempt counter missing after upgrade migration';
  END IF;
  IF to_regclass('public.auth_login_contexts') IS NULL THEN
    RAISE EXCEPTION 'Login-context signal table missing after upgrade migration';
  END IF;
  IF to_regclass('public.passkey_credentials_principal_id_idx') IS NULL THEN
    RAISE EXCEPTION 'Passkey principal index missing after upgrade';
  END IF;
END $$;
SQL

echo "PostgreSQL migrations passed: clean install, schema constraints, migration history, and timestamp-preserving upgrade."
