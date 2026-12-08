# Momken Auth public domain

Canonical public application URL: `https://auth.momken.com`

**Current routing status:** this hostname currently serves the isolated development instance on the development VPS. It is not a production deployment.

## Development instance (active on the development VPS)

The development instance is running independently from other applications on dedicated loopback ports:

- Admin web app: `127.0.0.1:3300` (Next.js development server).
- API: `127.0.0.1:3301` (NestJS); the API host is configurable with `HOST`, defaulting to `0.0.0.0` for backward compatibility.
- Same-origin API proxy: `http://127.0.0.1:3300/v1/*` forwards to the API on port `3301`.
- Development database: `apps/api/.data/momken-auth-domain-dev.sqlite` (separate from the earlier local development database and all production databases).
- Private runtime environment and encryption key: `/home/barakanid/.config/momken-auth-dev.env` (mode `0600`; never commit or print this file).
- Logs: `/home/barakanid/.local/log/momken-auth-api.log` and `/home/barakanid/.local/log/momken-auth-admin.log`.

The development process is healthy through the public HTTPS hostname: `/v1/health`, OIDC discovery, and JWKS all return `200` with normal TLS certificate verification. The public console title is `Momken Auth Console`.

The API is explicitly bound to `127.0.0.1` via `HOST=127.0.0.1`; the admin app is also bound to loopback. The dedicated ports avoid the existing services on `3000` and `3001`.

**Development hostname activation completed on 2026-12-08:** Nginx now routes `auth.momken.com` to the admin app at `127.0.0.1:3300`; the Next.js same-origin `/v1/*` proxy forwards to the API at `127.0.0.1:3301`. Both application services remain bound to loopback. A dedicated Let's Encrypt certificate was issued for `auth.momken.com` and normal TLS hostname verification succeeds.

## Production environment (not deployed)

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

## TLS and public routing status

The development hostname resolves to `164.68.114.231`. A dedicated Let's Encrypt certificate is installed at `/etc/letsencrypt/live/auth.momken.com/`; its SAN contains `auth.momken.com` and its current expiry is 2027-03-08. Certbot's systemd renewal timer is enabled. HTTP redirects to HTTPS, and HSTS is sent only after TLS is established.

Public checks completed with normal certificate verification:

- `GET /` returns `200` and the Momken Auth Console HTML.
- `GET /v1/health` returns `200` from the API.
- `GET /v1/.well-known/openid-configuration` returns issuer `https://auth.momken.com/v1` and the expected JWKS URI.
- `GET /v1/.well-known/jwks.json` returns a signing key set.

The production environment remains separate and has not been configured or deployed. The canonical hostname currently serves development, so production must not be attached to this hostname concurrently. Before a future production cutover:

1. Prepare the isolated production host, production database, secrets, backups, and rollback plan.
2. Schedule an explicit cutover of `auth.momken.com` from the development instance to production; do not point this development Nginx site at production services.
3. Configure the production admin app and API on their dedicated loopback ports, then verify the production environment values above.
4. Run production migrations only after backup and explicit approval, then perform the controlled routing cutover.
5. Verify `/v1/health`, OIDC discovery issuer, JWKS, login, logout, secure cookie attributes, passkey origin, and email links using normal TLS verification.

The development Nginx site and dedicated certificate were installed on the development VPS. No production environment, production database, or production service was changed.

## Applied development Nginx configuration

Two reviewed templates are stored in `deploy/nginx/`:

- `auth.momken.com.http-bootstrap.conf`: temporary HTTP-01 challenge-only server; all other paths return 404.
- `auth.momken.com.conf`: final HTTP-to-HTTPS redirect and TLS reverse proxy to the development admin app at `127.0.0.1:3300`. The app's `/v1/*` proxy continues to reach the API at `127.0.0.1:3301`.

The HTTP bootstrap template was used for ACME HTTP-01 issuance, then replaced by `deploy/nginx/auth.momken.com.conf`. The installed site is `/etc/nginx/sites-available/auth.momken.com`, enabled through `/etc/nginx/sites-enabled/auth.momken.com`; the bootstrap copy is retained as `/etc/nginx/sites-available/auth.momken.com.http-bootstrap.bak`. The live proxy targets only the isolated development ports `127.0.0.1:3300` and `127.0.0.1:3301`.

`nginx -t` passes. It emits an existing unrelated warning about protocol options redefined in `/etc/nginx/sites-enabled/momken-domains:38`; this work did not alter that shared site.

The ACME challenge was verified over public HTTP before certificate issuance. Do not use `curl -k`, disable certificate verification, or copy another domain's certificate. The development virtual host does not authorize production routing.
