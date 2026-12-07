# Phase 5A — Shared API rate limiting

## Delivered

- Replaced NestJS's process-local throttler storage with a database-backed implementation.
- Uses atomic `INSERT .. ON CONFLICT .. DO UPDATE .. RETURNING` bucket updates, supported by SQLite and PostgreSQL.
- Keeps the existing global and endpoint-specific `@Throttle` limits.
- Separates counters by throttler policy and tracker key; stores a SHA-256 digest instead of the raw tracker value.
- Supports fixed request windows and block durations without in-memory state, so API instances share counters through the configured database.
- Adds the `rate_limit_buckets` migration for both development SQLite and production PostgreSQL.
- Extends PostgreSQL startup schema validation to require the new table.
- Existing per-account failed-login lockout and MFA failure auditing remain in place.

## Operational notes

- Development continues to use the local SQLite database; no Docker or host database service is required.
- Production uses the configured PostgreSQL database. The migration is additive and does not rewrite existing identity data.
- Expired buckets are reset on the next request for the same key. A future maintenance task can prune old, inactive bucket rows during low-traffic periods.
- This phase does not run production migrations or deploy the service.

## Validation

- Unit coverage includes limits, policy/client isolation, expiry reset, concurrent increments, and tracker-key hashing.
- PostgreSQL migration rehearsal uses a disposable PostgreSQL 17 cluster.
