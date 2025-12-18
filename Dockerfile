# =====================================================
# POTATO PROPAGANDA - Dockerfile
# Production-ready container for the Root Cellar
# =====================================================

FROM node:18-alpine AS base

# Install dependencies for native modules
RUN apk add --no-cache libc6-compat

WORKDIR /app

# Copy package files
COPY package*.json ./

# =====================================================
# Dependencies stage
# =====================================================
FROM base AS deps

# Install production dependencies
RUN npm ci --only=production

# =====================================================
# Builder stage
# =====================================================
FROM base AS builder

# Install all dependencies (including dev)
RUN npm ci

# Copy source code
COPY . .

# Build if needed (for TypeScript projects)
# RUN npm run build

# =====================================================
# Production stage
# =====================================================
FROM node:18-alpine AS runner

WORKDIR /app

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 potato

# Copy necessary files
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/server-production.js ./
COPY --from=builder /app/package.json ./

# Copy public folder if exists
COPY --from=builder /app/public ./public

# Set ownership
RUN chown -R potato:nodejs /app

# Switch to non-root user
USER potato

# Expose port
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3001/api/health || exit 1

# Set environment
ENV NODE_ENV=production
ENV PORT=3001

# Start the server
CMD ["node", "server-production.js"]
