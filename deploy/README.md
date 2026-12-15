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

## Configure secrets

Create the server-only `.env` file with generated strong defaults:

```sh
openssl rand -hex 32
openssl rand -base64 32
```

Run `./deploy/init-env.sh` from the repository root. It creates `.env` with a random PostgreSQL password, a base64-encoded 32-byte encryption key, and a random initial administrator password. The administrator credentials are saved in `INITIAL_ADMIN_CREDENTIALS.txt` with file permissions restricted to the owner. Keep both files private. Back up `AUTH_ENCRYPTION_KEY` securely: encrypted MFA/OIDC secrets cannot be decrypted if it is lost or changed.

Set SMTP values before testing email verification and password reset. Confirm the administrator bootstrap procedure before exposing the service to users.

## Deploy

```sh
docker compose --env-file .env -f docker-compose.yml up -d --build
docker compose --env-file .env -f docker-compose.yml ps
docker compose --env-file .env -f docker-compose.yml logs --tail=200 app
```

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
