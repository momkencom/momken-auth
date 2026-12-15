# Development deployment image. Build and runtime share the same pinned Node major.
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate
COPY --from=build --chown=node:node /app /app
RUN chmod 0755 /app/deploy/entrypoint.sh
USER node
EXPOSE 3000
ENTRYPOINT ["/app/deploy/entrypoint.sh"]
