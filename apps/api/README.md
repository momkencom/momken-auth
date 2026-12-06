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

## Database

- Development/test: SQLite at `apps/api/.data/momken-auth.sqlite`.
- Production: PostgreSQL via `DATABASE_URL`.
- ORM: Drizzle. SQLite and PostgreSQL migrations are generated separately.

```bash
# SQLite (default outside production)
pnpm --filter @momken-auth/api db:generate
pnpm --filter @momken-auth/api db:migrate

# PostgreSQL migration generation
NODE_ENV=production DATABASE_URL=postgresql://localhost/momken_auth pnpm --filter @momken-auth/api db:generate
```

No Docker is used for local development. Never commit `.env` files or database files.

## Quality gates

```bash
pnpm --filter @momken-auth/api typecheck
pnpm --filter @momken-auth/api lint
pnpm --filter @momken-auth/api test
pnpm --filter @momken-auth/api test:e2e
pnpm --filter @momken-auth/api build
```
