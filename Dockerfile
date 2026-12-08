# Passron: the CLI of the secrets gateway, downloaded here so curl stays out of the app image.
# The app runs on Node 24 too: the CLI needs it, and the gateway reaches the HTTP clients of the
# app through NODE_USE_ENV_PROXY, which older versions of Node ignore.
FROM node:24-alpine AS passron

RUN apk add --no-cache curl \
 && mkdir -p /opt/passron/cli \
 && curl -fsSL https://passron.live/downloads/passron-cli.tar.gz | tar -xz -C /opt/passron/cli \
 && test -f /opt/passron/cli/dist/passron.mjs \
 && node --no-warnings /opt/passron/cli/dist/passron.mjs --version

FROM node:24-alpine AS base

WORKDIR /app

FROM base AS deps

COPY package.json package-lock.json* ./
RUN npm ci || npm install

FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build

FROM base AS runner

ENV NODE_ENV=production

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /app/drizzle ./drizzle

# With PASSRON_TOKEN set, docker-passron.sh runs the migration and the server inside `passron gateway`,
# which delivers the secrets of tracklime/production. Without it, the app starts as before, with the env of Dokploy.
COPY --from=passron /opt/passron /opt/passron
COPY docker-passron.sh ./docker-passron.sh
RUN printf '#!/bin/sh\nexport PASSRON_URL="${PASSRON_URL:-https://passron.live}"\nexec node --no-warnings /opt/passron/cli/dist/passron.mjs "$@"\n' \
      > /usr/local/bin/passron \
 && chmod +x /usr/local/bin/passron ./docker-passron.sh \
 && passron --version
ENV PASSRON_CREDENTIAL_STORE=file

EXPOSE 3000

ENTRYPOINT ["/app/docker-passron.sh"]
CMD ["sh", "-c", "npx drizzle-kit migrate && node dist/server.cjs"]
