# syntax=docker/dockerfile:1
# Single image: Express API + Socket.IO + built React client on one origin.

# ---- Build: compile server and client ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
# --ignore-scripts: skips husky (no .git) and the test-only MongoDB binary download
RUN npm ci --ignore-scripts
COPY tsconfig.base.json ./
COPY server server
COPY client client
RUN npm run build

# ---- Runtime: server production dependencies + build output only ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=5000 \
    CLIENT_DIST_DIR=/app/client/dist \
    UPLOADS_DIR=/app/uploads
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev --ignore-scripts --workspace=server && npm cache clean --force
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/client/dist client/dist
# Incident photos; owned by the runtime user so a fresh named volume inherits write access
RUN mkdir -p /app/uploads && chown node:node /app/uploads

USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/dist/server.js"]
