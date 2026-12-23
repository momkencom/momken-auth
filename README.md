# Momken Auth

Standalone, on-premise enterprise identity and authentication platform for one organization and its applications.

## Product principles

- Self-hosted control of identities, credentials, sessions, signing keys, OAuth clients, and audit data.
- Standards-first federation: OAuth 2.0 and OpenID Connect are implemented; SAML 2.0 and LDAP/Active Directory federation are planned.
- One organization per installation with multiple registered applications, exact redirect URI allowlists, scopes, and client policies.
- Modular monolith with explicit API and admin-console boundaries.
- SQLite for development and tests; PostgreSQL for production. No Docker is used for development.
- NestJS + TypeScript + Drizzle ORM for the API; Next.js + shadcn/ui for the admin console.

## Repository layout

- `apps/api` — NestJS identity, session, MFA, administration, OAuth 2.0, and OIDC API.
- `apps/admin` — Next.js sign-in, account, QR approval, OAuth authorization, and administration console.
- `docs/` — architecture decisions and phase delivery notes.

## Development

Requirements: Node.js 22+ and pnpm 12+.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm --filter @momken-auth/api db:migrate
pnpm dev
```

The development launcher builds the API and starts it on port `3001`, then starts the admin app on port `3000`. The admin app proxies `/v1/*` requests to the API. Set `MOMKEN_API_PORT`, `PORT`, or `MOMKEN_API_URL` to override these defaults.

## Quality gates

```bash
pnpm test
pnpm run test:e2e
pnpm run test:postgres-migrations  # requires pg_virtualenv / PostgreSQL server binaries
pnpm run typecheck
pnpm run lint
pnpm run build
pnpm audit
```

## Security status

This repository is under active development and is not yet approved for production identity workloads. Before production use, complete the remaining release gates: deployment-specific backup/restore and disaster-recovery drills, production-environment migration rehearsal, OAuth/OIDC conformance testing, threat modeling, and an independent security review. SAML, LDAP/AD federation, and consent-policy administration are not yet implemented. WebAuthn/passkey registration, passwordless authentication, credential management, global session revocation, configurable absolute/idle session lifetimes, per-principal concurrent-session caps, configurable password minimums and recent-password history, and shared database-backed rate limiting are implemented; full FIDO conformance and production security review remain release gates.
