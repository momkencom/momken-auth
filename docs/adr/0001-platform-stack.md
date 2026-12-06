# ADR 0001: Platform Stack and Deployment Model

- Status: Accepted
- Date: 2026-12-07

## Context
Momken Auth must be a standalone on-premise enterprise identity service for one organization and multiple applications. Local development must be light and must not require Docker. Production must support PostgreSQL.

## Decision
- NestJS + TypeScript modular monolith.
- Drizzle ORM; SQLite in development and PostgreSQL in production.
- Next.js admin console with shadcn/ui preset `b0`.
- OAuth 2.0 / OpenID Connect as the primary application integration protocol.
- SAML 2.0 and LDAP/Active Directory federation as enterprise capabilities.
- No Docker in development.

## Consequences
The database adapter and migration strategy must be tested against both engines. Protocol-specific logic remains behind bounded contexts and adapters. Production readiness requires protocol conformance, threat modeling, and independent security review.
