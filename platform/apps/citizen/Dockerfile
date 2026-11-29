# Build context: monorepo root
#   docker build -f apps/citizen/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://api.example.in -t pzh-citizen .

FROM node:22-alpine AS build
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
# Public URLs of the sibling portals (portal switcher, certificate links). Empty -> localhost defaults.
ARG NEXT_PUBLIC_CITIZEN_URL=
ARG NEXT_PUBLIC_GOV_URL=
ARG NEXT_PUBLIC_BANK_URL=
ENV NEXT_PUBLIC_CITIZEN_URL=$NEXT_PUBLIC_CITIZEN_URL NEXT_PUBLIC_GOV_URL=$NEXT_PUBLIC_GOV_URL NEXT_PUBLIC_BANK_URL=$NEXT_PUBLIC_BANK_URL

# Manifests first for better layer caching
COPY package.json package-lock.json* ./
COPY packages ./packages
COPY apps ./apps
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
RUN npm run build -w @pzh/citizen

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /repo/apps/citizen/.next/standalone ./
COPY --from=build --chown=app:app /repo/apps/citizen/.next/static ./apps/citizen/.next/static
COPY --from=build --chown=app:app /repo/apps/citizen/public ./apps/citizen/public
USER app
EXPOSE 3000
CMD ["node", "apps/citizen/server.js"]
