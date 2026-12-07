# Momken Auth API

NestJS API for the Momken Auth on-premise identity platform.

## Local development

Run from the repository root (Node.js 22+, pnpm 12+):

```bash
pnpm install
pnpm --filter @momken-auth/api db:migrate
pnpm dev
```

The API listens on `127.0.0.1:3000` by default. Health endpoint: `GET /v1/health`.

## Authentication endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/v1/auth/register` | Create an identity and send email verification |
| POST | `/v1/auth/verify-email` | Consume a one-time verification token |
| POST | `/v1/auth/login` | Verify password; set a session cookie or return an MFA challenge |
| GET | `/v1/auth/me` | Resolve the current server-side session |
| POST | `/v1/auth/logout` | Revoke the current session and clear its cookie |
| POST | `/v1/auth/password-reset/request` | Request a one-time reset link |
| POST | `/v1/auth/password-reset/confirm` | Change password and revoke active sessions and pending MFA challenges |
| GET | `/v1/auth/mfa/totp/status` | Read the signed-in user's TOTP status and remaining recovery codes |
| POST | `/v1/auth/mfa/totp/enroll` | Start TOTP enrollment; returns a secret and `otpauth://` URI once |
| POST | `/v1/auth/mfa/totp/confirm` | Confirm enrollment and receive ten one-time recovery codes |
| POST | `/v1/auth/mfa/totp/challenge` | Complete password sign-in using a TOTP or unused recovery code |
| GET | `/v1/.well-known/jwks.json` | Publish public RSA signing keys for token verification |

## Database

- Development/test: SQLite at `apps/api/.data/momken-auth.sqlite`.
- Production: PostgreSQL via `DATABASE_URL`.
- ORM and migration generation: Drizzle. SQLite and PostgreSQL migrations are separate.
- No Docker is used for local development.

```bash
# SQLite (default outside production)
pnpm --filter @momken-auth/api db:generate
pnpm --filter @momken-auth/api db:migrate

# PostgreSQL migration generation
NODE_ENV=production DATABASE_URL=postgresql://user:password@host:5432/momken_auth pnpm --filter @momken-auth/api db:generate
```

## Environment

Copy `apps/api/.env.example` to `apps/api/.env`. Configure SMTP to deliver verification and password-reset messages. Generate `AUTH_ENCRYPTION_KEY` with `openssl rand -base64 32` before enabling MFA; preserve a secure backup because TOTP secrets are encrypted with this key. Production must set `APP_PUBLIC_URL` to the externally reachable HTTPS base URL, set `AUTH_ENCRYPTION_KEY`, and use PostgreSQL. The API refuses to start in production without a valid encryption key. Do not commit `.env` files or database files.

## Quality gates

```bash
pnpm --filter @momken-auth/api typecheck
pnpm --filter @momken-auth/api lint
pnpm --filter @momken-auth/api test
pnpm --filter @momken-auth/api test:e2e
pnpm --filter @momken-auth/api build
```

## OIDC signing-key foundation

- The JWKS endpoint lazily creates a 2048-bit RSA key pair on first use.
- Private PKCS#8 material is encrypted at rest with AES-256-GCM and `AUTH_ENCRYPTION_KEY`; only public JWK fields are exposed.
- JWT signing uses RS256 and a stable `kid`.
- Rotation keeps prior public keys in JWKS with a retiring state so existing tokens remain verifiable.
- The current rotation operation is an internal service method, not an exposed administrator endpoint. OAuth/OIDC authorization and token endpoints are not implemented yet.

## MFA behavior

- TOTP follows RFC 6238 (SHA-1, six digits, 30-second period, ±1 step tolerance).
- TOTP enrollment requires current-password reauthentication. Confirming enrollment revokes other active sessions while retaining the session used to confirm. Seeds are encrypted at rest using AES-256-GCM and `AUTH_ENCRYPTION_KEY`.
- A password login for an MFA-enabled account returns a short-lived, one-use MFA challenge; it does not create a session cookie until the second factor succeeds.
- TOTP time steps cannot be reused. Recovery codes are random, stored as SHA-256 digests, and each can be used once. Ten codes are shown only when enrollment is confirmed.
- Password reset revokes active sessions and pending MFA challenges.
- MFA disablement, recovery-code regeneration, WebAuthn/passkeys, and encryption-key rotation workflows remain future work.

## Security status

This is an active development build, not a production-ready identity provider. Distributed throttling, MFA disablement/recovery-code regeneration, WebAuthn/passkeys, refresh-token rotation, session management, backup/restore drills, protocol conformance, and independent security review remain release gates.
