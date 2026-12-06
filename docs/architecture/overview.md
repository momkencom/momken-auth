# Architecture Overview

## Deployment shape
A single-organization modular monolith deployed on-premise. One API process initially hosts the identity domain and protocol endpoints; the admin console is a separate Next.js application. Horizontal API scaling is supported by shared PostgreSQL persistence and externally managed signing keys.

## Bounded contexts
1. **Identity** — principals, profile, identifiers, lifecycle, verification.
2. **Credentials** — password hashes, passkeys, TOTP, recovery codes, external identities.
3. **Authentication** — sign-in orchestration, risk checks, MFA challenges.
4. **Sessions** — browser/device sessions, refresh-token families, revocation.
5. **OAuth/OIDC** — clients, grants, consent, authorization codes, token issuance, discovery, JWKS, userinfo, revocation, introspection.
6. **SAML** — metadata, IdP/SP configuration, SSO/SLO, assertion validation, replay defense.
7. **Directory Federation** — LDAP/Active Directory connections, sync, group mapping, connection health.
8. **Policy** — authentication requirements, allowed factors, client-level controls, lockout and session policy.
9. **Audit** — append-only security events and administrative activity.
10. **Key Management** — signing/encryption key lifecycle, rotation, JWKS publication, key status.

## Dependency direction
HTTP/protocol adapters -> application use cases -> domain services -> repository interfaces. Infrastructure adapters implement repository interfaces using Drizzle. Protocol adapters must not query tables directly. Domain modules must not depend on NestJS controllers.

## Data strategy
Drizzle schema and migrations are shared across SQLite and PostgreSQL where practical. Database-specific differences are isolated behind repository adapters. Production uses PostgreSQL transactions and concurrency-safe one-time token consumption. SQLite is only the local development/test database.

## Security architecture
- Asymmetric signing keys with `kid`, rotation overlap, and published public JWKS.
- Short-lived access tokens; rotating refresh tokens with reuse detection.
- Authorization Code + PKCE for public clients; confidential clients authenticate at token endpoint.
- Exact redirect URI matching, `state`, `nonce`, issuer/audience checks, and strict algorithm allowlists.
- Password hashing with Argon2id; constant-time secret comparisons where applicable.
- CSRF-safe browser sessions, secure HttpOnly cookies, origin validation, and session rotation.
- TOTP/passkey enrollment confirmation, recovery-code hashing, rate limits, lockouts, and replay prevention.
- SAML signature and XML hardening, strict audience/recipient/time validation, and assertion replay cache.
- LDAP TLS, certificate verification, least-privilege bind identity, bounded queries, and explicit group mapping.
- Append-only audit events with redaction and correlation IDs.

## External dependencies
SMTP and SMS are adapters, not hard requirements for core identity. Google/GitHub/Microsoft social login requires configured upstream credentials and connectivity. LDAP/SAML federation is optional per deployment.
