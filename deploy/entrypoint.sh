#!/bin/sh
set -eu

echo "Applying Momken Auth PostgreSQL migrations..."
npm run db:migrate --workspace=apps/api

echo "Starting Momken Auth API, MCP runtime, and admin console..."
exec node scripts/start.mjs
