# Build context: monorepo root
#   docker build -f apps/pda/Dockerfile -t pzh-pda --build-arg NEXT_PUBLIC_API_URL=http://localhost:8000 .

FROM node:26-alpine AS builder
WORKDIR /repo
RUN apk add --no-cache libc6-compat

# Install only the workspaces this app needs
COPY package.json ./
COPY packages/api-client/package.json packages/api-client/
COPY apps/pda/package.json apps/pda/
RUN npm install --no-audit --no-fund

COPY packages ./packages
COPY apps/pda ./apps/pda

ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
# Public URLs of the sibling portals (portal switcher, certificate links). Empty -> localhost defaults.
ARG NEXT_PUBLIC_CITIZEN_URL=
ARG NEXT_PUBLIC_GOV_URL=
ARG NEXT_PUBLIC_BANK_URL=
ENV NEXT_PUBLIC_CITIZEN_URL=$NEXT_PUBLIC_CITIZEN_URL NEXT_PUBLIC_GOV_URL=$NEXT_PUBLIC_GOV_URL NEXT_PUBLIC_BANK_URL=$NEXT_PUBLIC_BANK_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w @pzh/pda

FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3002 \
    HOSTNAME=0.0.0.0

RUN addgroup -S app && adduser -S app -G app
COPY --from=builder --chown=app:app /repo/apps/pda/.next/standalone ./
COPY --from=builder --chown=app:app /repo/apps/pda/.next/static ./apps/pda/.next/static
COPY --from=builder --chown=app:app /repo/apps/pda/public ./apps/pda/public

USER app
EXPOSE 3002
CMD ["node", "apps/pda/server.js"]
