# Phase 1 — Repository Foundation and Identity Core

## Scope
- Establish the pnpm workspace and NestJS API application.
- Configure strict TypeScript, formatting, linting, and TDD test runner.
- Add Drizzle with SQLite development configuration and PostgreSQL production configuration.
- Define initial identity, credential, verification, session, application/client, audit, and key metadata schemas.
- Implement health/readiness endpoints and database connectivity checks.
- Establish migrations and test database lifecycle.

## Acceptance gates
- Clean install and reproducible lockfile.
- `typecheck`, lint, focused tests, full tests, and production build pass.
- SQLite local startup works without Docker.
- PostgreSQL migration and repository contract tests pass before production deployment.
- No password/token/private key is persisted or logged in plaintext.
- No OAuth/SAML protocol is declared production-ready until dedicated conformance and security tests pass.

## Next phases
2. Identity lifecycle and password authentication.
3. Sessions, token rotation, MFA, and passkeys.
4. OAuth 2.0 / OIDC provider and developer SDK.
5. SAML 2.0 federation.
6. LDAP/Active Directory federation and group mapping.
7. Admin console, policy controls, audit search, and operations.
8. Hardening, conformance, backup/restore, and production installer.
