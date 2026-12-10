# Two images come out of this file:
#   logixa-app    (default target)   the Next.js server
#   logixa-tools  (--target tools)   source + full toolchain, for the one-off `migrate` and `seed` jobs
# The pipeline builds both once per source tree and pushes them to ghcr.io; the server only pulls them
# (.github/workflows/deploy.yml, deploy/ci-deploy.sh). Layers are ordered so that a release normally
# changes only the small top ones: the ~1 GB of dependencies and Prisma's engines are re-downloaded
# only when package-lock.json (or, for the engines, the schema) changes.

# ---------- base ----------
FROM node:22-bookworm-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1

# ---------- deps ----------
FROM base AS deps
COPY package.json package-lock.json ./
# Install scripts must run: they download Prisma's engines for this platform. The client is generated
# in its own step below, so a schema change doesn't invalidate this (large) layer.
RUN PRISMA_SKIP_POSTINSTALL_GENERATE=1 npm ci
COPY prisma ./prisma
RUN npx prisma generate

# ---------- tools (also the base of the build) ----------
FROM deps AS tools
COPY . .

# ---------- build ----------
FROM tools AS build
# Next's build cache (.next/cache) lives in a BuildKit cache mount: it speeds up the next build of
# this builder (the pipeline carries it from run to run, see deploy.yml) and never ends up in an image. The traced
# node_modules are moved out of the standalone output so the runtime image can keep them in a layer
# of their own, which stays the same from one release to the next.
# The pipeline passes SKIP_BUILD_CHECKS=1: its `Checks` job runs the same lint and type-check (route
# types included) on the same source, and no image is published or released unless it passed. Any other
# build of this file checks them here as usual.
ARG SKIP_BUILD_CHECKS=0
RUN --mount=type=cache,id=logixa-next-cache,target=/app/.next/cache \
  npm run build && mv .next/standalone/node_modules .next/standalone-node_modules

# ---------- runtime ----------
FROM base AS runner
RUN groupadd -r -g 1001 app && useradd -r -u 1001 -g app app \
  && mkdir -p /app/storage && chown app:app /app /app/storage
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 STORAGE_DIR=/app/storage
# Least-changing layers first (each COPY is cached by content, so unchanged ones are reused as-is).
COPY --from=deps --chown=app:app /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=deps --chown=app:app /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=deps --chown=app:app /app/prisma ./prisma
COPY --from=build --chown=app:app /app/.next/standalone-node_modules ./node_modules
COPY --from=build --chown=app:app /app/public ./public
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Collections and indexes are synced by the `migrate` job (docker-compose.yml) before the app starts.
CMD ["node", "server.js"]
