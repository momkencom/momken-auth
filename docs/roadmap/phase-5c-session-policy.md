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
