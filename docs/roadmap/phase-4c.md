# Phase 4C — PostgreSQL migration and startup safety

Status: implemented and verified against an isolated PostgreSQL 17 cluster.

## Findings and fixes

- The first PostgreSQL migration attempted to convert timestamp columns to epoch-millisecond `bigint` while `now()` defaults were still attached. PostgreSQL rejected the conversion because the defaults could not be cast automatically.
- Migration `0001_zippy_red_ghost.sql` now drops each timestamp default before changing the column type. Existing timestamp values are converted with `EXTRACT(EPOCH) * 1000`, preserving their epoch-millisecond meaning.
- PostgreSQL connection failures previously caused the API to log a warning and silently use a placeholder database. Production startup now fails closed with a clear connection error and a bounded five-second connection timeout.
- PostgreSQL startup now validates the complete required application table set. A connected but unmigrated or partially migrated database is rejected with an actionable migration instruction.

## Automated verification

Run:

```bash
pnpm run test:postgres-migrations
```

The script uses `pg_virtualenv` to create and destroy a disposable PostgreSQL 17 cluster. It verifies:

- All six Drizzle migrations apply successfully through the official migration runner.
- All 16 application tables exist after a clean install.
- QR login columns, foreign keys, and the single-active signing-key partial unique index exist.
- The migration journal contains all six applied migration records.
- Existing timestamp values survive the timestamp-to-epoch-millisecond upgrade for principals, clients, credentials, email addresses, and audit events.

No persistent development or production database is created or modified by this test.

## Operational requirement

Apply production migrations as a controlled deployment pre-step:

```bash
NODE_ENV=production DATABASE_URL="$DATABASE_URL" pnpm --filter @momken-auth/api db:migrate
```

Only start the API after the migration command succeeds. Runtime startup independently checks database connectivity and the required application tables. This does not replace a production backup, restore rehearsal, or schema-change approval process.
