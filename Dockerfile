# syntax=docker/dockerfile:1.7

FROM oven/bun:1 AS bun_bin

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY --from=bun_bin /usr/local/bin/bun /usr/local/bin/bun
ENV NODE_ENV=development
COPY package.json bun.lock ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/mcp/package.json ./apps/mcp/package.json
COPY apps/admin/package.json ./apps/admin/package.json
RUN bun install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# One-shot PostgreSQL migration runner (used by docker-compose.prod.yml `migrate` service).
FROM node:22-bookworm-slim AS migrate
ENV NODE_ENV=production
WORKDIR /app/apps/api
COPY --from=build --chown=node:node /app/node_modules /app/node_modules
COPY --from=build --chown=node:node /app/apps/api/package.json ./package.json
COPY --from=build --chown=node:node /app/apps/api/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/api/drizzle.config.ts ./drizzle.config.ts
COPY --from=build --chown=node:node /app/apps/api/drizzle ./drizzle
COPY --from=build --chown=node:node /app/apps/api/src/database/schema.pg.ts ./src/database/schema.pg.ts
USER node
CMD ["./node_modules/.bin/drizzle-kit", "migrate"]

# NestJS identity & federation API runtime.
FROM node:22-bookworm-slim AS api
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001
WORKDIR /app/apps/api
COPY --from=build --chown=node:node /app/node_modules /app/node_modules
COPY --from=build --chown=node:node /app/apps/api/package.json ./package.json
COPY --from=build --chown=node:node /app/apps/api/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/api/dist ./dist
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/v1/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--no-warnings", "dist/main"]

# Streamable HTTP MCP gateway runtime (zero third-party runtime dependencies).
FROM node:22-bookworm-slim AS mcp
ENV NODE_ENV=production
ENV MOMKEN_MCP_HOST=0.0.0.0
ENV MOMKEN_MCP_PORT=3002
WORKDIR /app/apps/mcp
COPY --from=build --chown=node:node /app/apps/mcp/package.json ./package.json
COPY --from=build --chown=node:node /app/apps/mcp/dist ./dist
USER node
EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3002/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--no-warnings", "dist/http-server.js"]

# Next.js standalone production runtime (proxies /v1/* and /mcp to internal services).
FROM node:22-bookworm-slim AS admin
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/admin/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/admin/.next/static ./apps/admin/.next/static
RUN mkdir -p /app/apps/admin/public /app/apps/admin/.next/cache && chown -R node:node /app/apps/admin/public /app/apps/admin/.next/cache
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/admin/server.js"]

# Single-container fallback target for existing docker-compose.yml / Coolify deployments.
FROM node:22-bookworm-slim AS app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node:node /app /app
RUN chmod 0755 /app/deploy/entrypoint.sh
USER node
EXPOSE 3000
ENTRYPOINT ["/app/deploy/entrypoint.sh"]
