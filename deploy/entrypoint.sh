#!/bin/sh
set -eu

echo "Applying Momken Auth PostgreSQL migrations..."
pnpm --filter @momken-auth/api db:migrate

echo "Starting Momken Auth API and admin console..."
exec node scripts/start.mjs
