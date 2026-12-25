# ==========================================
# Stage 1: Build Frontend and Server Bundle
# ==========================================
FROM node:26-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# ==========================================
# Stage 2: Production Runtime
# ==========================================
FROM node:26-alpine AS runner
ENV NODE_ENV=production \
    PORT=3020 \
    OPEN_BROWSER=false
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy built server bundle and static frontend assets
COPY --from=builder --chown=node:node /app/dist ./dist

# Copy database schema for startup migrations
COPY --from=builder --chown=node:node /app/db ./db

# The server reads these relative to its working directory at runtime (status portal, report templates)
COPY --from=builder --chown=node:node /app/status ./status
COPY --from=builder --chown=node:node /app/public/templates ./public/templates

# Files the server writes at runtime; mount a volume here so they survive redeploys
RUN mkdir -p /app/server/data && chown node:node /app/server/data
VOLUME ["/app/server/data"]

# Run as the unprivileged user shipped in the node image
USER node

EXPOSE 3020

# Container healthcheck for monitoring backend service availability
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3020/api/health || exit 1

CMD ["node", "dist/server.cjs"]
