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
pnpm --filter @momken-auth/api db:migrate

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
  app_tables integer;
  qr_columns integer;
  foreign_keys integer;
  migration_rows integer;
BEGIN
  SELECT count(*) INTO app_tables
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
  IF app_tables <> 16 THEN
    RAISE EXCEPTION 'Expected 16 application tables after migration, found %', app_tables;
  END IF;

  SELECT count(*) INTO qr_columns
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'qr_login_sessions';
  IF qr_columns <> 9 THEN
    RAISE EXCEPTION 'Expected 9 QR login columns, found %', qr_columns;
  END IF;

  SELECT count(*) INTO foreign_keys
  FROM information_schema.table_constraints
  WHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY';
  IF foreign_keys <> 15 THEN
    RAISE EXCEPTION 'Expected 15 foreign keys, found %', foreign_keys;
  END IF;

  IF to_regclass('public.signing_keys_single_active') IS NULL THEN
    RAISE EXCEPTION 'Missing single-active signing-key index';
  END IF;

  SELECT count(*) INTO migration_rows FROM drizzle.__drizzle_migrations;
  IF migration_rows <> 6 THEN
    RAISE EXCEPTION 'Expected 6 Drizzle migration records, found %', migration_rows;
  END IF;

  IF (SELECT data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'principals' AND column_name = 'created_at') <> 'bigint' THEN
    RAISE EXCEPTION 'principals.created_at must be bigint epoch milliseconds';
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
for migration in apps/api/drizzle/postgres/000{1,2,3,4,5}_*.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$migration"
done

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
END $$;
SQL

echo "PostgreSQL migrations passed: clean install, schema constraints, migration history, and timestamp-preserving upgrade."
