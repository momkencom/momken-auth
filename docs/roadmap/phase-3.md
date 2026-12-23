# Phase 3 — MFA Foundation and Authentication Challenges

## Implemented
- RFC 6238 TOTP using SHA-1, six digits, 30-second steps, and a ±1 step clock-skew window.
- TOTP enrollment requires current-password reauthentication and remains pending until the user confirms a valid authenticator code.
- Confirming TOTP enrollment revokes all other active sessions while retaining the session used to confirm.
- TOTP seeds are encrypted at rest with AES-256-GCM using a deployment-managed 32-byte `AUTH_ENCRYPTION_KEY`.
- MFA-enabled password sign-in returns a short-lived five-minute challenge and does not issue an authenticated session until MFA succeeds.
- One-time TOTP step replay prevention.
- Ten high-entropy recovery codes are generated at enrollment, shown once, stored as SHA-256 digests, and individually consumed.
- TOTP can be disabled only after current-password and second-factor verification; recovery-code regeneration invalidates the previous set and returns the new set once.
- Password reset revokes active sessions and pending MFA challenges.
- Authenticated TOTP status, enrollment, and confirmation endpoints.
- Audit events for enrollment start, MFA enablement, challenge creation, successful second-factor sign-in, and failed MFA attempts.
- SQLite and PostgreSQL Drizzle migrations.

## Endpoints
- `GET /v1/auth/mfa/totp/status`
- `POST /v1/auth/mfa/totp/enroll`
- `POST /v1/auth/mfa/totp/confirm`
- `POST /v1/auth/mfa/totp/disable`
- `POST /v1/auth/mfa/totp/recovery-codes/regenerate`
- `POST /v1/auth/mfa/totp/challenge`

## Operational requirements
- Generate the encryption key with `openssl rand -base64 32` and keep it in a secret manager or protected environment file.
- Back up the encryption key separately from the database. Losing it makes existing TOTP seeds undecryptable.
- Do not rotate the key until a versioned key-rotation/migration procedure is implemented.
- Production startup validates that `AUTH_ENCRYPTION_KEY` is present and is a valid 32-byte base64 key.
- Enforce HTTPS at the reverse proxy in production.

## Not yet implemented
- Adaptive risk-based authentication and per-account challenge lockout improvements.
- User session/device inventory and remote session revocation UI.
- Independent security review and external authenticator interoperability matrix.
