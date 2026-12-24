# Phase 4C — PostgreSQL migration and startup safety

Status: implemented; the repository contains an isolated PostgreSQL 17 migration verification script. Run it successfully in CI or a controlled test environment before treating PostgreSQL migration readiness as verified.

## Findings and fixes

- PostgreSQL migrations convert timestamp columns to epoch-millisecond `bigint` while preserving existing timestamp values.
- PostgreSQL connection failures cause production startup to fail closed with a clear connection error and a bounded five-second connection timeout.
- PostgreSQL startup validates the required application table set. A connected but unmigrated or partially migrated database is rejected with an actionable migration instruction.

## Automated verification

Run:

```bash
npm run test:postgres-migrations
```

The script uses `pg_virtualenv` to create and destroy a disposable PostgreSQL 17 cluster. Its current assertions verify:

- A clean install through the official Drizzle migration runner.
- Exactly 29 application tables after a clean install (including federation, consent policy, MCP management, and M2M token tables).
- Nine QR login session columns, `auth_sessions.last_activity_at`, `auth_sessions.step_up_verified_at`, `federation_oauth_states.session_id`, the `application_clients` columns `consent_policy`, `grant_types_json`, and `post_logout_redirect_uris_json`, and the `security_policies` session/password policy columns.
- Exactly 30 foreign keys, required signing-key, passkey, federation, consent, MCP, and M2M indexes, and 16 Drizzle migration records (`0000`–`0015`).
- PostgreSQL atomic rate-limit upsert behavior.
- Timestamp-preserving upgrades for principals, clients, credentials, email addresses, and audit events through `0015_session_and_password_policies.sql`.
- Existing sessions are forced to reauthenticate when the idle-timeout timestamp is introduced.
- Existing `application_clients` rows receive safe default values (`consent_policy = 'always'`, `grant_types_json = '["authorization_code","refresh_token"]'`, `post_logout_redirect_uris_json = '[]'`).

No persistent development or production database is created or modified by this test.

## Operational requirement

Apply production migrations as a controlled deployment pre-step, only after taking and verifying a recoverable backup:

```bash
NODE_ENV=production DATABASE_URL="$DATABASE_URL" npm run db:migrate --workspace=apps/api
```

Only start the API after the migration command succeeds. Runtime startup independently checks database connectivity and the required application tables and columns. This test does not replace a production backup, restore rehearsal, disaster-recovery drill, or schema-change approval process.

## Verification boundary

The existence of this script is not evidence that it has passed in the current CI run. The current CI workflow runs API and Admin checks but does not invoke `test:postgres-migrations`; track successful PostgreSQL 17 execution separately before production approval.
