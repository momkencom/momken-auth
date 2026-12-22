# Momken Auth API

NestJS API for the Momken Auth on-premise identity platform.

## Local development

Run from the repository root with Node.js 22+ and pnpm 12+:

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm --filter @momken-auth/api db:migrate
pnpm dev
```

The development launcher starts the API on port `3001` and the admin app on `0.0.0.0:3000`. Health endpoint: `GET /v1/health`; readiness endpoint: `GET /v1/ready`.

## Authentication and account endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/v1/auth/register` | Create an identity and send email verification |
| POST | `/v1/auth/verify-email` | Consume a one-time verification token |
| POST | `/v1/auth/verify-email/resend` | Resend verification without disclosing account existence |
| POST | `/v1/auth/login` | Password authentication; returns an MFA challenge or secure session cookie |
| POST | `/v1/auth/logout` | Revoke the current session and clear its cookie |
| GET/PATCH | `/v1/auth/me` | Read or update the signed-in profile |
| POST | `/v1/auth/change-password` | Change password and revoke other sessions |
| POST | `/v1/auth/password-reset/request` | Request a one-time reset link |
| POST | `/v1/auth/password-reset/confirm` | Consume reset token and revoke active sessions and MFA challenges |
| GET | `/v1/auth/sessions` | List the signed-in user's sessions |
| POST | `/v1/auth/sessions/:sessionId/revoke` | Revoke a session |
| POST | `/v1/auth/sessions/revoke-all` | Revoke every active session, including the current session, and clear its cookie |
| GET | `/v1/auth/grants` | List the signed-in user's OAuth grants |
| POST | `/v1/auth/grants/:familyId/revoke` | Revoke an OAuth grant family |
| POST | `/v1/auth/qr/create` | Create a short-lived QR sign-in request |
| POST | `/v1/auth/qr/poll` | Poll QR sign-in status using the one-time poll secret |
| GET | `/v1/auth/qr/inspect` | Inspect a QR request from an authenticated device |
| POST | `/v1/auth/qr/approve` | Approve QR sign-in from an authenticated device |
| POST | `/v1/auth/qr/deny` | Deny a QR sign-in request |
| GET | `/v1/auth/mfa/totp/status` | Read TOTP status and remaining recovery codes |
| POST | `/v1/auth/mfa/totp/enroll` | Start TOTP enrollment; returns the secret once |
| POST | `/v1/auth/mfa/totp/confirm` | Confirm TOTP enrollment and return one-time recovery codes |
| POST | `/v1/auth/mfa/totp/challenge` | Complete login with TOTP or an unused recovery code |
| POST | `/v1/auth/mfa/totp/disable` | Disable TOTP after password and second-factor reauthentication |
| POST | `/v1/auth/mfa/totp/recovery-codes/regenerate` | Rotate recovery codes after reauthentication |
| POST | `/v1/auth/passkeys/registration/options` | Start passkey registration after password reauthentication |
| POST | `/v1/auth/passkeys/registration/verify` | Verify and save a passkey credential |
| POST | `/v1/auth/passkeys/authentication/options` | Start passwordless passkey authentication |
| POST | `/v1/auth/passkeys/authentication/verify` | Verify a passkey and issue a secure session cookie |
| GET | `/v1/auth/passkeys` | List the signed-in user's passkeys without exposing public keys |
| POST | `/v1/auth/passkeys/:credentialId/revoke` | Revoke a passkey after password reauthentication |

Session policy: `AUTH_SESSION_TTL_MS` defaults to 12 hours; `AUTH_SESSION_IDLE_TIMEOUT_MS` defaults to 30 minutes. Both are positive millisecond values, bounded to 30 days, and idle timeout cannot exceed absolute lifetime. Authenticated requests refresh activity; idle sessions are revoked on their next use.

## Passkeys / WebAuthn

Configure `WEBAUTHN_RP_ID`, `WEBAUTHN_RP_NAME`, and `WEBAUTHN_ORIGIN` before enabling passkeys. `WEBAUTHN_ORIGIN` must be the exact browser origin (scheme, hostname, and optional port, with no path); the RP ID must equal that hostname or be a parent domain. Production requires HTTPS. The development defaults are `localhost` and `http://localhost:3000`.

Registration requires an authenticated session and current-password reauthentication. Registration and authentication challenges are random, stored only as SHA-256 digests, expire after five minutes, and are consumed once. User verification is required for both ceremonies. Credential public keys, signature counters, backup/device metadata, and user-assigned labels are stored; private authenticator material never reaches the server. Authentication is discoverable/passwordless and issues the same secure session cookie as password login. A passkey assertion with verified user presence and user verification is treated as phishing-resistant MFA for that sign-in. Passkey removal requires password reauthentication and is audited.

## OAuth 2.0 and OpenID Connect

| Method | Path | Purpose |
|---|---|---|
| GET | `/v1/.well-known/openid-configuration` | OIDC provider discovery metadata |
| GET | `/v1/.well-known/jwks.json` | Publish public RSA signing keys |
| GET | `/v1/oauth/authorize/context` | Validate a client request and return authorization-screen context |
| POST | `/v1/oauth/authorize` | Issue a short-lived authorization code for the signed-in user |
| POST | `/v1/oauth/token` | Exchange authorization code or rotate refresh token |
| GET | `/v1/oauth/userinfo` | Return claims allowed by the access token's scopes |
| POST | `/v1/oauth/revoke` | Revoke a token for its authenticated client or an administrator |
| POST | `/v1/oauth/introspect` | Introspect tokens for confidential clients or administrators |

Security behavior:

- Authorization Code flow requires PKCE with `S256`; redirect URIs are matched exactly against the client's allowlist.
- Authorization codes are random, stored as SHA-256 digests, expire after five minutes, and are atomically consumed once.
- Public clients use PKCE without a client secret. Confidential clients authenticate using an Argon2-hashed secret; Basic and form-post client authentication are supported.
- Access tokens are opaque bearer tokens with a 15-minute lifetime. Refresh tokens are opaque, stored as hashes, and expire after seven days.
- Refresh tokens rotate on use. Reuse of a consumed refresh token revokes its token family.
- ID tokens are signed with RS256. Private RSA key material is encrypted at rest with `AUTH_ENCRYPTION_KEY`; JWKS exposes public fields only.
- Revocation authenticates the client (or an administrator session) and only revokes tokens issued to that client. Unknown or foreign tokens return the non-disclosing success response.
- Introspection requires a confidential client or administrator session.

## Administrator API

All `/v1/admin/*` endpoints require an administrator session.

- Principals: list, inspect, create, change status/role, verify email, revoke sessions, and reset MFA.
- Clients: list, create, update, enable/disable, and rotate confidential client secrets.
- Grants: list and revoke OAuth token families.
- Signing keys: list, rotate, and revoke keys.
- Audit: inspect security and administrative audit events.

The first administrator can be created through the one-time bootstrap flow or seeded with `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD`. Environment seeding is create-only: if the normalized email already belongs to a principal, startup does not change that principal's password, role, verification state, or status. Use the authenticated account-recovery or password-change flow for credential changes; do not use bootstrap environment variables to rotate an existing administrator. Remove bootstrap credentials from the environment after provisioning.

## Database and migrations

- Development/test: SQLite at `apps/api/.data/momken-auth.sqlite`.
- Production: PostgreSQL via `DATABASE_URL`.
- Drizzle schemas and migration histories are maintained separately for SQLite and PostgreSQL.
- No Docker is used for local development.

```bash
# SQLite migration generation and application
pnpm --filter @momken-auth/api db:generate
pnpm --filter @momken-auth/api db:migrate

# PostgreSQL migration generation (does not apply the migration)
NODE_ENV=production DATABASE_URL=postgresql://user:password@host:5432/momken_auth pnpm --filter @momken-auth/api db:generate
```

Migration `0005` creates the QR login session table; migration `0006` adds shared API rate-limit buckets for both dialects. PostgreSQL migrations are verified against an isolated PostgreSQL 17 cluster by `pnpm run test:postgres-migrations`. The test covers clean Drizzle installs, required tables/indexes/foreign keys, migration history, and timestamp-preserving upgrades. Run the same migration command against the production database as a deployment pre-step. API startup fails closed if PostgreSQL is unreachable or any required application table is missing.

All global and endpoint-specific `@Throttle` policies use atomic database-backed counters. SQLite is used in development and PostgreSQL in production, so multiple API instances share limits without relying on process-local memory. Tracker keys are SHA-256 digests rather than raw IP/key strings. Existing per-account lockout (10 consecutive failures within 15 minutes) and MFA failure auditing remain enabled. Expired buckets reset on the next request for that key; old inactive rows can be pruned by a future maintenance job.

## Environment

Copy `apps/api/.env.example` to `apps/api/.env`. Configure SMTP for verification and password-reset email. Generate `AUTH_ENCRYPTION_KEY` with `openssl rand -base64 32`; back it up securely because TOTP secrets and private signing keys are encrypted with it. Set `APP_PUBLIC_URL` to the externally reachable public origin without the `/v1` suffix; production requires HTTPS and PostgreSQL. Do not commit `.env` files or database files.

## Quality gates

```bash
pnpm --filter @momken-auth/api typecheck
pnpm --filter @momken-auth/api lint
pnpm --filter @momken-auth/api test
pnpm --filter @momken-auth/api test:e2e
pnpm run test:postgres-migrations  # disposable PostgreSQL 17 cluster; requires pg_virtualenv
pnpm --filter @momken-auth/api build
pnpm --filter @momken-auth/admin typecheck
pnpm --filter @momken-auth/admin lint
pnpm --filter @momken-auth/admin build
pnpm audit
```

## Remaining release gates

Deployment-specific backup/restore and disaster-recovery drills, production-environment migration rehearsal, OAuth/OIDC and FIDO conformance testing, threat modeling, and independent security review remain required before production use. SAML, LDAP/AD federation, and consent-policy administration are future work.
