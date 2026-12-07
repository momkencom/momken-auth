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
| POST | `/v1/auth/login` | Verify password and set an HttpOnly session cookie |
| GET | `/v1/auth/me` | Resolve the current server-side session |
| POST | `/v1/auth/logout` | Revoke the current session and clear its cookie |
| POST | `/v1/auth/password-reset/request` | Request a one-time reset link |
| POST | `/v1/auth/password-reset/confirm` | Change password and revoke active sessions |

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

Copy `apps/api/.env.example` to `apps/api/.env`. Configure SMTP to deliver verification and password-reset messages. Production must set `APP_PUBLIC_URL` to the externally reachable HTTPS base URL and use PostgreSQL. Do not commit `.env` files or database files.

## Quality gates

```bash
pnpm --filter @momken-auth/api typecheck
pnpm --filter @momken-auth/api lint
pnpm --filter @momken-auth/api test
pnpm --filter @momken-auth/api test:e2e
pnpm --filter @momken-auth/api build
```

## Security status

This is an active development build, not a production-ready identity provider. Multi-instance throttling, MFA/passkeys, refresh-token rotation, backup/restore drills, protocol conformance, and independent security review remain release gates.
