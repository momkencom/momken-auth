# Phase 4A — OIDC Signing Keys and JWKS Foundation

## Implemented
- `jose`-based RS256 signing primitives.
- Lazily generated 2048-bit RSA key pair with a stable RFC 7638 JWK thumbprint `kid`.
- PKCS#8 private key encrypted at rest with AES-256-GCM and the deployment-managed `AUTH_ENCRYPTION_KEY`.
- Public-only JWKS publication at `GET /v1/.well-known/jwks.json`.
- JWT signing helper with bounded expiry (1 second to 24 hours).
- Key rotation marks the previous active key as retiring and retains its public key in JWKS for verification overlap.
- A partial unique index enforces one active signing key; in-process first-use initialization is coalesced.
- SQLite and PostgreSQL Drizzle migrations.

## Security properties
- Private key parameters are never included in JWKS.
- The private key is not stored in plaintext in the database.
- Production startup validates the encryption key before the API starts.
- Old public keys remain available after rotation; new tokens use the new `kid`.

## Not yet implemented
- Administrator-authenticated key rotation/revocation controls and automated key retirement windows.
- OIDC discovery metadata and authorization/token/userinfo/revocation/introspection endpoints.
- Authorization Code + PKCE, redirect URI validation, client authentication, nonce/state, consent, and refresh-token rotation.
- External OIDC conformance and interoperability tests.
