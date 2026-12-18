# Audit worker: one Cloud Run job execution per audit.
# Build from the repository root:  docker build -f apps/worker/Dockerfile -t audit-worker .
FROM mcr.microsoft.com/playwright:v1.63.0-noble

ENV NODE_ENV=production \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
WORKDIR /app

# Only the workspaces the worker needs, so Next.js stays out of this image.
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/worker/package.json apps/worker/
RUN npm ci --omit=dev --workspace @auditor/worker --include-workspace-root=false \
 && npm cache clean --force

COPY tsconfig.base.json ./
COPY packages/core packages/core
COPY apps/worker apps/worker
COPY db db

# Chromium runs as a non-root user with its sandbox on.
USER pwuser
WORKDIR /app/apps/worker
ENTRYPOINT ["node", "--import", "tsx", "src/main.ts"]
