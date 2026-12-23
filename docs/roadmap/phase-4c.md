# Phase 4C — PostgreSQL migration and startup safety

Status: implemented; the repository contains an isolated PostgreSQL 17 migration verification script. Run it successfully in CI or a controlled test environment before treating PostgreSQL migration readiness as verified.

## Findings and fixes

- PostgreSQL migrations convert timestamp columns to epoch-millisecond `bigint` while preserving existing timestamp values.
- PostgreSQL connection failures cause production startup to fail closed with a clear connection error and a bounded five-second connection timeout.
- PostgreSQL startup validates the required application table set. A connected but unmigrated or partially migrated database is rejected with an actionable migration instruction.

## Automated verification

Run:

```bash
pnpm run test:postgres-migrations
```

The script uses `pg_virtualenv` to create and destroy a disposable PostgreSQL 17 cluster. Its current assertions verify:

- A clean install through the official Drizzle migration runner.
- Exactly 20 application tables after a clean install.
- Nine QR login session columns and the `auth_sessions.last_activity_at` idle-timeout column.
- Exactly 18 foreign keys, required signing-key and passkey indexes, and 11 Drizzle migration records.
- PostgreSQL atomic rate-limit upsert behavior.
- Timestamp-preserving upgrades for principals, clients, credentials, email addresses, and audit events.
- Existing sessions are forced to reauthenticate when the idle-timeout timestamp is introduced.

No persistent development or production database is created or modified by this test.

## Operational requirement

Apply production migrations as a controlled deployment pre-step, only after taking and verifying a recoverable backup:

```bash
NODE_ENV=production DATABASE_URL="$DATABASE_URL" pnpm --filter @momken-auth/api db:migrate
```

Only start the API after the migration command succeeds. Runtime startup independently checks database connectivity and the required application tables. This test does not replace a production backup, restore rehearsal, disaster-recovery drill, or schema-change approval process.

## Verification boundary

The existence of this script is not evidence that it has passed in the current CI run. The current CI workflow runs API and Admin checks but does not invoke `test:postgres-migrations`; track successful PostgreSQL 17 execution separately before production approval.
