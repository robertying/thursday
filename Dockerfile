# syntax=docker/dockerfile:1
FROM node:lts-alpine AS base

# Node 25+ no longer bundles corepack, so install it explicitly. Only the stages
# that run pnpm build on this; the runner stays on plain base.
FROM base AS tooling
RUN npm install -g corepack && corepack enable

FROM tooling AS deps
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# corepack installs the pnpm that `packageManager` pins and checks its hash.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  corepack install && pnpm install --frozen-lockfile --store-dir /pnpm/store

# Builds on deps to reuse node_modules and the pnpm download.
FROM deps AS builder

ARG GRAPHQL_API_URL
ENV GRAPHQL_API_URL=$GRAPHQL_API_URL
ENV NEXT_TELEMETRY_DISABLED=1

COPY . .

# Codegen introspects Hasura. The admin secret is mounted for this step only, so it is
# never stored in a layer, the image config or the build cache.
RUN --mount=type=secret,id=graphql_admin_secret,env=GRAPHQL_ADMIN_SECRET pnpm codegen
RUN pnpm build

FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# The runtime only needs node, so drop the bundled npm. Next.js writes its image
# and fetch cache under .next/cache, so that directory alone belongs to `node`.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
  && mkdir -p .next/cache && chown node:node .next/cache

# The app stays root-owned and read-only to the `node` user.
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/static ./.next/static

USER node

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Any answer short of a server error means the app is up.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/', { redirect: 'manual' }).then(r => process.exit(r.status < 500 ? 0 : 1), () => process.exit(1))"]

CMD ["node", "server.js"]
