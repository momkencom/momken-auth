# Momken Auth public domain

Canonical public application URL: `https://auth.momken.com`

## Development instance (active on the development VPS)

The development instance is running independently from other applications on dedicated loopback ports:

- Admin web app: `127.0.0.1:3300` (Next.js development server).
- API: `127.0.0.1:3301` (NestJS); the API host is configurable with `HOST`, defaulting to `0.0.0.0` for backward compatibility.
- Same-origin API proxy: `http://127.0.0.1:3300/v1/*` forwards to the API on port `3301`.
- Development database: `apps/api/.data/momken-auth-domain-dev.sqlite` (separate from the earlier local development database and all production databases).
- Private runtime environment and encryption key: `/home/barakanid/.config/momken-auth-dev.env` (mode `0600`; never commit or print this file).
- Logs: `/home/barakanid/.local/log/momken-auth-api.log` and `/home/barakanid/.local/log/momken-auth-admin.log`.

The development process is currently healthy: `/v1/health` returns `200`, OIDC discovery returns issuer `https://auth.momken.com/v1`, and JWKS returns `200` when requested through the admin proxy. These checks were performed against loopback, not through the public hostname.

The API is explicitly bound to `127.0.0.1` via `HOST=127.0.0.1`; the admin app is also bound to loopback. The dedicated ports avoid the existing services on `3000` and `3001`.

**Public hostname activation is still pending on the development VPS:** the current certificate presented for `auth.momken.com` is for `database.momken.com`, and the Nginx virtual host has not been installed. A privileged administrator must install a certificate with `auth.momken.com` in its SAN and add a development-only Nginx server block proxying to `127.0.0.1:3300`. Do not route the domain until normal TLS hostname verification succeeds. No existing Nginx site, certificate, DNS record, or other application process has been changed.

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

## Prepared development Nginx configuration

Two reviewed templates are stored in `deploy/nginx/`:

- `auth.momken.com.http-bootstrap.conf`: temporary HTTP-01 challenge-only server; all other paths return 404.
- `auth.momken.com.conf`: final HTTP-to-HTTPS redirect and TLS reverse proxy to the development admin app at `127.0.0.1:3300`. The app's `/v1/*` proxy continues to reach the API at `127.0.0.1:3301`.

These files are templates only; neither has been installed or activated. A privileged administrator should first confirm that `auth.momken.com` is intended to route to this development VPS and that inbound TCP 80/443 reach it. Then:

1. Create `/var/www/letsencrypt` and install the HTTP bootstrap server block as `/etc/nginx/sites-available/auth.momken.com`; enable only that site.
2. Run `nginx -t` and reload Nginx. Verify the ACME challenge path is reachable over plain HTTP.
3. Issue the hostname-specific certificate with Certbot webroot: `certbot certonly --webroot -w /var/www/letsencrypt -d auth.momken.com`.
4. Replace the bootstrap server block with `deploy/nginx/auth.momken.com.conf`, then run `nginx -t` and reload Nginx.
5. Verify `curl -fsS https://auth.momken.com/v1/health`, OIDC discovery, and JWKS with normal TLS verification; confirm the certificate SAN includes `auth.momken.com`.

Do not use `curl -k`, disable certificate verification, or enable HSTS until the valid certificate is installed. Do not copy or modify another domain's certificate. These instructions do not authorize production routing; this virtual host targets only the isolated development ports 3300/3301.
