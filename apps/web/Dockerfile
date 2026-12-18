# Web app: Next.js standalone output on Cloud Run.
# Build from the repository root:  docker build -f apps/web/Dockerfile -t auditor-web .
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @auditor/web --include-workspace-root=false
COPY tsconfig.base.json ./
COPY packages/core packages/core
COPY apps/web apps/web
RUN npm run build --workspace @auditor/web

FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=8080 HOSTNAME=0.0.0.0 AUDIT_LAUNCHER=cloudrun
WORKDIR /app
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 8080
CMD ["node", "apps/web/server.js"]
