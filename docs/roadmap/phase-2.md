# Phase 2 — Identity Lifecycle and Password Authentication

## Implemented
- Normalized email identity registration with uniqueness enforcement.
- Argon2id password hashing (19 MiB memory, 2 iterations, parallelism 1).
- Email verification with 256-bit opaque tokens, SHA-256 token digests at rest, 24-hour expiry, and one-time consumption.
- Password sign-in with generic credential errors and a server-side opaque session (12-hour lifetime).
- HttpOnly, SameSite=Strict session cookie; Secure is enabled in production.
- Session lookup and logout/revocation.
- Password reset with one-hour one-time tokens; reset revokes all existing sessions.
- Append-only audit events for registration, verification, login success/failure, reset, and notification delivery failures.
- SMTP adapter with TLS 1.2 minimum; email delivery failures do not change the public registration/reset acknowledgement.
- DTO validation, unknown-field rejection, global IP throttling, and tighter per-route limits for registration/login/reset requests.
- Production requires `APP_PUBLIC_URL` over HTTPS.

## Security properties
- Passwords are never stored in plaintext.
- Verification/reset/session tokens are never stored in plaintext; only SHA-256 digests are persisted.
- Email existence is not disclosed by registration/reset response bodies.
- Unknown-user password attempts use a dummy Argon2id hash to reduce timing differences.
- OAuth redirect URIs and protocol token issuance are not part of this phase.

## Verification
- Unit/integration tests use real SQLite and a fake SMTP boundary.
- E2E tests cover register → verify → login cookie → session introspection → logout.
- PostgreSQL schema/migration is generated and reviewed; applying it against a live PostgreSQL instance remains a deployment gate.

## Known limitations / next phase
- The current throttle store is in-memory and per-process; multi-instance production needs a shared rate-limit store.
- Account-level adaptive lockout, MFA/TOTP, WebAuthn/passkeys, refresh-token rotation, and device/session management UI are not yet implemented.
- Email delivery is synchronous through SMTP; a durable encrypted/outbox delivery worker is a future operational improvement.
- Independent security review and protocol conformance testing are required before production use.
