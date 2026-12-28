# syntax=docker/dockerfile:1
# Build context is the REPO ROOT, not apps/platform.
#   docker build -f apps/platform/Dockerfile -t college-ecosystem-platform .
# bun walks up to the workspace root on install, so the root bun.lock is the only
# lockfile it keeps current; the per-app ones drift and fail --frozen-lockfile.

FROM node:22-slim AS deps
WORKDIR /repo
RUN npm install -g bun@1
# Manifests only, so this layer is cached until a dependency actually changes.
# Every workspace member is needed for bun to resolve the `apps/*` graph.
COPY package.json bun.lock ./
COPY apps/platform/package.json ./apps/platform/
COPY apps/server/package.json ./apps/server/
COPY apps/mail-server/package.json ./apps/mail-server/
RUN bun install --frozen-lockfile --filter platform

FROM node:22-slim AS builder
WORKDIR /repo
COPY --from=deps /repo ./
COPY apps/platform ./apps/platform

# NEXT_PUBLIC_* is inlined into the client bundle at build time, so it has to be real here.
ARG NEXT_PUBLIC_BASE_SERVER_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_BASE_SERVER_URL=$NEXT_PUBLIC_BASE_SERVER_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY

# No server secrets here: the container app injects them at runtime, and anything
# in ARG/ENV lands in image history. DEPLOY_TARGET stays unset for the Node build.
ENV NODE_ENV=production
WORKDIR /repo/apps/platform
RUN npm run build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0

RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs app

# The server build bundles every dependency but the ones below, so the image needs only those and srvx.
COPY --from=builder --chown=app:nodejs /repo/apps/platform/dist ./dist
COPY --from=builder --chown=app:nodejs /repo/node_modules/srvx ./node_modules/srvx
# Kept external in vite.config.ts: they load their model and pdfjs worker from disk.
COPY --from=builder --chown=app:nodejs /repo/node_modules/@context-dot-dev/tablextract ./node_modules/@context-dot-dev/tablextract
COPY --from=builder --chown=app:nodejs /repo/node_modules/pdfjs-dist ./node_modules/pdfjs-dist

USER app
EXPOSE 3000
CMD ["node", "node_modules/srvx/bin/srvx.mjs", "serve", "--prod", "--entry", "./dist/server/server.js", "--static", "../client", "--port", "3000", "--host", "0.0.0.0"]
