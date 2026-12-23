# Phase 5C — Configurable session lifetime and idle timeout

- Added a shared, validated session policy. Defaults: 12-hour absolute lifetime and 30-minute inactivity timeout.
- Added `AUTH_SESSION_TTL_MS` and `AUTH_SESSION_IDLE_TIMEOUT_MS` environment settings (milliseconds, bounded to 30 days; idle must not exceed absolute).
- Every password, MFA, QR, and passkey-issued session now receives the configured absolute expiration and initial activity timestamp.
- Every authenticated session use refreshes its activity timestamp. Sessions idle beyond the configured timeout are revoked and rejected.
- Added SQLite and PostgreSQL migrations for `auth_sessions.last_activity_at`. Existing sessions are assigned timestamp `0` and must reauthenticate after migration rather than receiving an unearned fresh idle window.
- PostgreSQL startup validation now checks the required session activity column, not just table names.
- PostgreSQL migration rehearsal covers clean install and upgrade of an existing session row.

## Domain target

The canonical public URL is `https://auth.momken.com`; production OIDC issuer will be `https://auth.momken.com/v1`. Activation is blocked until the hostname has a valid matching TLS certificate. See `docs/deployment/auth-momken-domain.md`.

No production database, DNS, reverse proxy, TLS certificate, environment, or running service was changed.


## Concurrent session cap

- Added `AUTH_SESSION_MAX_CONCURRENT` (default 10, valid range 1–100).
- Password, MFA, QR, federation, and passkey sign-ins enforce the cap in the same transaction that creates the new session.
- The newest existing sessions are retained; the oldest active sessions are revoked before the new session is inserted.
- PostgreSQL issuers serialize on the principal row; SQLite uses its existing immediate transaction lock.
- Revocation is recorded as `auth.concurrent_session_limit` with only the configured limit and revoked count.
- No session token, credential, or other authentication secret is written to the audit event.


## Password policy and history

- Added `AUTH_PASSWORD_MIN_LENGTH` (default 12, valid range 12–64) and `AUTH_PASSWORD_HISTORY_COUNT` (default 5, valid range 0–10).
- Password change and reset validate the configured minimum and reject the current password plus the configured number of recently used passwords.
- History stores only Argon2id password hashes, is pruned to the configured count, and is deleted when history is disabled.
- Password-history reads, writes, and credential replacement occur in the same transaction; credential-row updates serialize concurrent changes.


## MFA challenge attempt limit

- Added an atomic `attempt_count` to each MFA login challenge.
- Five invalid TOTP or recovery-code attempts consume the challenge and return HTTP 429; a new password sign-in is required to obtain another challenge.
- Failure audit events include only the method, attempt count, and lock status; submitted authenticator and recovery codes are never stored.
- Account-level lockout continues to aggregate MFA and password failures over its existing rolling window.


## Suspicious login-context signals

- Password and MFA completion flows record keyed HMAC fingerprints for the request IP and user-agent, using a domain-separated key derived from `AUTH_ENCRYPTION_KEY`.
- Only fingerprints are stored; raw IP addresses and user-agent strings are not persisted in the signal table or audit metadata.
- A changed IP and/or user-agent emits `auth.login_context_changed` with boolean change indicators. This is a detection signal only; risk-based step-up enforcement remains a separate release item.
