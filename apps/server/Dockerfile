# XGlance API image, built from the repository root: docker compose -f apps/server/docker-compose.yml build
# Node runs the TypeScript files directly, so there is no build step.

# Exact Node release and digest; change them together with the runtime image below, which must hold the same release.
FROM node:24.24.0-trixie-slim@sha256:dba4ec110a0d6a2f5c030319586a231e634325e344b80577e25f9cbf303aa6f7 AS dependencies
WORKDIR /app
# Corepack installs the pnpm version named in package.json.
RUN corepack enable
# The manifests of the server and the shared package it uses: all pnpm needs to install the server's production dependencies
# from the frozen lockfile.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --prod --frozen-lockfile --ignore-scripts --filter @xglance/server...
# The runtime image has no shell, so the empty folder for saved posts is made here.
RUN mkdir /saves

# Node 24.24.0 with no shell, package manager or other programs an attacker could use.
FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe
WORKDIR /app
# Everything belongs to root, so the server cannot change its own code. The shared package stays a workspace link, because
# Node runs TypeScript only from outside node_modules.
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/apps/server/node_modules ./apps/server/node_modules
COPY --chmod=u=rwX,go=rX packages/shared ./packages/shared
COPY --chmod=u=rwX,go=rX apps/server/package.json ./apps/server/
COPY --chmod=u=rwX,go=rX apps/server/src ./apps/server/src
# Saved posts are the only thing the server writes; docker-compose.yml mounts a volume here, which starts with this owner.
COPY --from=dependencies --chown=65532:65532 /saves /data

WORKDIR /app/apps/server
USER 65532:65532
EXPOSE 8787
ARG REVISION
LABEL org.opencontainers.image.revision=$REVISION
# The image starts Node itself, so SIGTERM reaches the server. The permission flags deny child processes, worker threads,
# native modules, every file outside /app and /data, and writing outside /data. node:sqlite does not check them; the
# read-only container, with /data its only writable volume, keeps the saved-posts file there.
CMD ["--permission", "--allow-fs-read=/app", "--allow-fs-read=/data", "--allow-fs-write=/data", "--disable-proto=throw", "--disable-sigusr1", "--max-old-space-size=384", "src/server.ts"]
