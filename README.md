# Momken Auth

Standalone, on-premise Enterprise Identity Platform for one organization and multiple applications.

## Product principles
- Self-hosted control of identities, credentials, sessions, signing keys, and audit data.
- Standards-first federation: OAuth 2.0, OpenID Connect, SAML 2.0, and LDAP/Active Directory integration.
- One organization per installation; multiple registered applications with isolated clients, redirect URIs, scopes, and policies.
- Modular monolith first; explicit module boundaries and stable protocols.
- SQLite for local development; PostgreSQL for production. No Docker in development.
- NestJS + TypeScript + Drizzle ORM for the API; Next.js + shadcn/ui preset `b0` for the admin console.

## Planned capabilities
Identity lifecycle, email/password and passwordless authentication, MFA/passkeys, OAuth/OIDC provider, SAML 2.0 IdP/SP capabilities, LDAP/AD federation, application/client registry, sessions, consent, policy enforcement, audit trails, key rotation, and developer SDKs.

## Repository layout
- `apps/api` — NestJS identity and protocol API
- `apps/admin` — Next.js administration console (planned)
- `packages/*` — shared contracts, SDKs, and configuration (planned)
- `docs/` — architecture, ADRs, and delivery plan

## Development
Requirements: Node.js 22+, pnpm 10+.

```bash
pnpm install
pnpm --filter @momken-auth/api dev
pnpm --filter @momken-auth/api test
```

The API uses SQLite locally through Drizzle. Production uses PostgreSQL through the same schema/repository boundary. Do not run Docker for development.

## Security status
This repository is under active development. Do not use it as an identity provider in production until the security and conformance gates in `docs/roadmap/phase-1.md` and subsequent release plans are satisfied.
