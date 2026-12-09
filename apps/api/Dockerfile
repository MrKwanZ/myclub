# Build from repository root:
#   docker build -f apps/api/Dockerfile -t myclub-api .
# Run (local smoke):
#   docker run --rm -p 4000:4000 --env-file apps/api/.env myclub-api

FROM node:20-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
# postinstall runs prisma generate; schema is copied in the runtime stage only.
RUN npm ci --ignore-scripts

FROM node:20-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && useradd --system --uid 1001 --create-home appuser
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
RUN npm run postinstall -w @myclub/api
ENV NODE_ENV=development
ENV PORT=4000
WORKDIR /app/apps/api
USER appuser
EXPOSE 4000
CMD ["npm", "run", "start"]