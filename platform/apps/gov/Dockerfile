# Build context: monorepo root
#   docker build -f apps/gov/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://api.example.gov.in -t pzh-gov .

FROM node:26-alpine AS deps
WORKDIR /repo
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json* ./
COPY packages/api-client/package.json packages/api-client/
COPY apps/gov/package.json apps/gov/
RUN if [ -f package-lock.json ]; then npm ci --workspace @pzh/gov --include-workspace-root; else npm install --workspace @pzh/gov --include-workspace-root; fi \
 && mkdir -p apps/gov/node_modules

FROM node:26-alpine AS builder
WORKDIR /repo
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
# Public URLs of the sibling portals (portal switcher, certificate links). Empty -> localhost defaults.
ARG NEXT_PUBLIC_CITIZEN_URL=
ARG NEXT_PUBLIC_GOV_URL=
ARG NEXT_PUBLIC_BANK_URL=
ENV NEXT_PUBLIC_CITIZEN_URL=$NEXT_PUBLIC_CITIZEN_URL NEXT_PUBLIC_GOV_URL=$NEXT_PUBLIC_GOV_URL NEXT_PUBLIC_BANK_URL=$NEXT_PUBLIC_BANK_URL
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/gov/node_modules ./apps/gov/node_modules
COPY package.json ./
COPY packages/api-client ./packages/api-client
COPY apps/gov ./apps/gov
RUN npm run build -w @pzh/gov

FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001
ENV HOSTNAME=0.0.0.0
RUN addgroup -S nodejs -g 1001 && adduser -S nextjs -u 1001 -G nodejs
COPY --from=builder --chown=nextjs:nodejs /repo/apps/gov/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /repo/apps/gov/.next/static ./apps/gov/.next/static
COPY --from=builder --chown=nextjs:nodejs /repo/apps/gov/public ./apps/gov/public
USER nextjs
EXPOSE 3001
CMD ["node", "apps/gov/server.js"]
