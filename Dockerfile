# syntax=docker/dockerfile:1.7

FROM node:22-bookworm AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-bookworm AS server-build
WORKDIR /src/server
COPY server/package.json server/package-lock.json ./
RUN npm ci
COPY server/ ./
RUN npm run build \
    && npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/data/bingo.db \
    COOKIE_SECURE=true \
    STATIC_DIR=/app/frontend/dist

WORKDIR /app
RUN useradd --create-home --uid 10001 --shell /usr/sbin/nologin appuser \
    && mkdir -p /data \
    && chown appuser:appuser /data

COPY --from=server-build /src/server/package.json /app/server/package.json
COPY --from=server-build /src/server/node_modules /app/server/node_modules
COPY --from=server-build /src/server/dist /app/server/dist
COPY --from=server-build /src/server/assets /app/server/assets
COPY --from=frontend /src/frontend/dist /app/frontend/dist

RUN chown -R appuser:appuser /app
USER appuser
EXPOSE 3000
VOLUME ["/data"]
WORKDIR /app/server
CMD ["node", "--experimental-sqlite", "dist/index.js"]
