# Phase 4B — OAuth 2.0 / OpenID Connect and administration console

Status: implemented in development; production rollout is not approved.

## Delivered

- OIDC discovery metadata at `/v1/.well-known/openid-configuration` and public JWKS at `/v1/.well-known/jwks.json`.
- Authorization Code flow with mandatory PKCE `S256`, exact redirect URI matching, allowlisted scopes, state/nonce support, hashed one-time authorization codes, and a five-minute code lifetime.
- Public and confidential application clients. Confidential secrets are hashed with Argon2 and can be rotated by administrators.
- Opaque access tokens (15-minute lifetime) and refresh tokens (seven-day lifetime) stored as hashes.
- Refresh-token rotation and token-family revocation on replay detection.
- RS256 ID tokens with encrypted private signing keys and public JWKS publication.
- UserInfo, client-authenticated token revocation, confidential-client/admin introspection, and administrator grant revocation.
- Administrator API for principals, clients, grants, signing keys, and audit events.
- Next.js admin console for account access, OAuth authorization, QR approval, principal/client/grant management, audit events, security settings, and signing-key operations.
- QR login database migrations for SQLite and PostgreSQL.

## Security decisions

- Authorization Code is the only interactive grant. Implicit and Resource Owner Password Credentials grants are not supported.
- PKCE `S256` is required for public and confidential clients.
- Redirect URI comparison is exact; wildcard redirect URIs are rejected during client provisioning.
- Authorization codes and opaque OAuth tokens are stored as digests, not plaintext.
- Refresh-token reuse revokes the token family.
- Token revocation requires an authenticated owning client or administrator session; a client cannot revoke another client's token.
- Introspection is limited to confidential clients and administrators.

These decisions follow the OAuth 2.0 Security Best Current Practice in RFC 9700, including PKCE and exact redirect URI matching: https://www.rfc-editor.org/rfc/rfc9700.html.

## Verification

- Unit tests cover password/session/MFA primitives, database behavior, encryption, and signing-key lifecycle.
- E2E tests cover registration, email verification, MFA, QR login, admin RBAC, client provisioning, OAuth Authorization Code + PKCE, refresh rotation/reuse detection, UserInfo, introspection, revocation, and signing-key management.
- SQLite migration `0005` was added for the QR login table after a fresh-database migration test exposed the missing table.
- PostgreSQL migration `0005` was generated; live PostgreSQL migration execution is still outstanding.

## Not yet complete

SAML 2.0, LDAP/Active Directory federation, WebAuthn/passkeys, consent-policy administration, distributed rate limiting, full OAuth/OIDC conformance suites, backup/restore drills, and independent security review remain future release gates.
