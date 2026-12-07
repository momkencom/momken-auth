# Momken Auth public domain

Canonical public application URL: `https://auth.momken.com`

## Production environment

```dotenv
APP_PUBLIC_URL=https://auth.momken.com
WEBAUTHN_RP_ID=auth.momken.com
WEBAUTHN_RP_NAME=Momken Auth
WEBAUTHN_ORIGIN=https://auth.momken.com
MOMKEN_API_URL=http://127.0.0.1:3001
MOMKEN_API_PORT=3001
PORT=3000
```

The admin Next.js application serves the public web UI and same-origin `/v1/*` proxy routes on port 3000. The API listens privately on port 3001. The Next.js proxy forwards `/v1/*` to the API and preserves secure session cookies and forwarded host/protocol headers. Keep both application ports bound to localhost behind the public reverse proxy in production.

OIDC issuer and endpoints will be:

- Issuer: `https://auth.momken.com/v1`
- Discovery: `https://auth.momken.com/v1/.well-known/openid-configuration`
- JWKS: `https://auth.momken.com/v1/.well-known/jwks.json`

## TLS activation gate

Do not enable login, passkeys, or production cookies on this hostname until the TLS certificate includes `auth.momken.com` in its Subject Alternative Names and a normal certificate-validating HTTPS request succeeds.

The hostname currently resolves to `164.68.114.231`, but the certificate presented during verification identifies only `database.momken.com` (SAN: `database.momken.com`). A normal `curl https://auth.momken.com/` therefore fails certificate hostname validation.

A diagnostic request with certificate verification disabled received a redirect to `/login`, but both `https://auth.momken.com/v1/health` and the OIDC discovery path returned HTML 404 responses rather than the Momken Auth API. On the VPS, ports 3000 and 3001 are already occupied, and their `/v1/health` probes also returned HTML 404 responses. The domain is therefore not currently routed to this repository's API; the existing listeners must be identified and coordinated before assigning Auth ports or changing Nginx.

Before production activation:

1. Issue/install a certificate whose SAN includes `auth.momken.com`.
2. Configure the Nginx `auth.momken.com` virtual host to proxy to the admin Next.js app on `127.0.0.1:3000`.
3. Keep the API on `127.0.0.1:3001`; Next.js handles `/v1/*` as the same-origin API proxy.
4. Set the production environment values above, run migrations only after backup and approval, then restart the service.
5. Verify `/v1/health`, OIDC discovery issuer, JWKS, login, logout, secure cookie attributes, passkey origin, and email links using normal TLS verification.

No DNS, Nginx, certificate, production environment, database, process, or running service was changed as part of this repository work.
