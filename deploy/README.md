# Momken Auth — development deployment

This stack is intended for the development host at `https://auth.momken.com`.
It keeps the existing Coolify dashboard at `https://deploy.momken.com` untouched.

## Architecture

- `app`: Next.js admin console on container port 3000 and NestJS API on 3001.
  The Next.js route handler proxies `/v1/*` to the API over loopback.
- `db`: PostgreSQL 17 with a named persistent volume.
- Traefik: HTTPS ingress through the existing external `coolify` network.
- PostgreSQL is reachable only on the private Compose network; no host ports are published.

The app startup runs Drizzle PostgreSQL migrations before launching the API and admin console.

## Coolify configuration

For a Coolify Docker Compose deployment, add the following as **runtime environment variables** (disable **Available at Buildtime** for secrets):

Required:
- `POSTGRES_PASSWORD`: strong random password (hex is URL-safe).
- `AUTH_ENCRYPTION_KEY`: base64-encoded 32-byte key.
- `ADMIN_SEED_PASSWORD`: strong initial administrator password.

Recommended defaults:
- `POSTGRES_DB=momken_auth`
- `POSTGRES_USER=momken_auth`
- `APP_PUBLIC_URL=https://auth.momken.com`
- `ADMIN_SEED_EMAIL=admin@momken.com`
- `AUTH_SESSION_TTL_MS=43200000`
- `AUTH_SESSION_IDLE_TIMEOUT_MS=1800000`
- `WEBAUTHN_RP_ID=auth.momken.com`
- `WEBAUTHN_RP_NAME=Momken Auth`
- `WEBAUTHN_ORIGIN=https://auth.momken.com`
- `SMTP_PORT=587`

Optional SMTP values: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`.

Generate secrets locally or in a trusted secret manager; do not commit them or paste them into logs:

```sh
openssl rand -hex 32
openssl rand -base64 32
openssl rand -hex 24
```

The Compose file intentionally allows secret values to be empty during image build because Coolify does not necessarily expose runtime-only variables to `docker compose build`. The database will not initialize without `POSTGRES_PASSWORD`, and the API will reject a missing/invalid `AUTH_ENCRYPTION_KEY` at runtime. This prevents build-time interpolation from blocking the image build without introducing committed or weak secret defaults.

For standalone Docker Compose, run `sh ./deploy/init-env.sh` from the repository root. It creates a private `.env` with generated secrets and writes the initial administrator credentials to `INITIAL_ADMIN_CREDENTIALS.txt` (owner-only permissions). Keep both files private. Back up `AUTH_ENCRYPTION_KEY` securely: encrypted MFA/OIDC secrets cannot be decrypted if it is lost or changed.

Set SMTP values before testing email verification and password reset. Confirm the administrator bootstrap procedure before exposing the service to users.

## Deploy

Standalone Compose:

```sh
docker compose --env-file .env -f docker-compose.yml up -d --build
docker compose --env-file .env -f docker-compose.yml ps
docker compose --env-file .env -f docker-compose.yml logs --tail=200 app
```

Coolify: trigger a new deployment after setting the runtime variables above. Do not set secret variables as build arguments.

Verify:
- `https://auth.momken.com/`
- `https://auth.momken.com/v1/health` is proxied to the API.
- `https://auth.momken.com/v1/ready` reports PostgreSQL readiness.

## Operations

```sh
docker compose --env-file .env -f docker-compose.yml logs -f app
docker compose --env-file .env -f docker-compose.yml restart app
docker compose --env-file .env -f docker-compose.yml pull db
```

Back up PostgreSQL before upgrades or migration changes. A basic logical backup is:

```sh
docker compose --env-file .env -f docker-compose.yml exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > momken-auth-$(date +%F).sql
```

Do not run `docker compose down -v` unless intentionally deleting all identity data.

## Security status

This is a development deployment, not a production approval. The repository's security notes still require backup/restore and disaster-recovery drills, production migration rehearsal, OAuth/OIDC conformance testing, threat modeling, and independent security review. Restrict access to this development hostname until those gates are complete.
