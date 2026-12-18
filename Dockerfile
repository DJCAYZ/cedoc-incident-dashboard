# ---- deps: install Linux node_modules (sharp etc. need Linux-native binaries) ----
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- build ----
FROM node:24-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# NEXT_PUBLIC_* values are baked into the browser code at build time.
ARG NEXT_PUBLIC_CARTO_KEY=""
ENV NEXT_PUBLIC_CARTO_KEY=$NEXT_PUBLIC_CARTO_KEY
RUN npm run build

# ---- run ----
FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
COPY --from=builder /app ./
EXPOSE 3000
# Apply any pending database migrations, then start the server.
CMD ["sh", "-c", "node node_modules/drizzle-kit/bin.cjs migrate && exec node node_modules/next/dist/bin/next start"]
