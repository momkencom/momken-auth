# Momken Auth — Domain Context

## Product boundary
Momken Auth is the central identity provider for one organization's internal and customer-facing applications. It authenticates principals and issues protocol tokens/assertions. Each relying application remains responsible for its domain authorization decisions unless a future centrally-managed policy feature is explicitly enabled.

## Ubiquitous language
- **Organization**: the single company operating this installation.
- **Principal**: a human or service identity that can authenticate.
- **Credential**: a proof mechanism bound to a principal (password hash, passkey, TOTP factor, recovery code, external identity).
- **Application**: a registered relying party or OAuth/OIDC client.
- **Identity Provider (IdP)**: Momken Auth when it authenticates users for other applications.
- **Service Provider (SP) / Relying Party (RP)**: an application delegating authentication to Momken Auth.
- **Federation**: trust with an external identity source or relying party using OIDC, SAML, or LDAP protocols.
- **Authentication Session**: server-side record representing an authenticated browser/device context.
- **Authorization Grant**: a time-bounded protocol grant such as an OAuth authorization code.
- **Signing Key**: asymmetric private/public key material used to sign tokens or SAML assertions.
- **Audit Event**: append-only security-relevant event with actor, target, outcome, and correlation metadata.

## Invariants
1. An identity is unique within the organization according to normalized identifiers and explicit verification rules.
2. Credentials and tokens are never stored or logged in plaintext.
3. OAuth redirect URIs are exact-match allowlisted values; wildcard redirects are forbidden.
4. Authorization Code + PKCE is the default browser/mobile OAuth flow.
5. Refresh-token rotation detects reuse and revokes the affected token family.
6. SAML assertions are signed, audience/recipient/condition checked, and replay-protected.
7. LDAP integration binds to an explicitly configured directory; it never silently provisions elevated local roles.
8. Security-sensitive changes produce audit events.
9. No production secrets or private signing keys are committed to Git.
10. Development is local SQLite; production is PostgreSQL. No Docker in development.
