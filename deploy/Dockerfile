FROM node:22-alpine AS web
WORKDIR /app
COPY shared shared
COPY web/package*.json web/
RUN cd web && npm ci
COPY web web
RUN node shared/i18n/build.mjs && cd web && npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY server/package*.json server/
RUN cd server && npm ci --omit=dev
COPY server server
COPY shared shared
COPY --from=web /app/web/dist web/dist
USER node
WORKDIR /app/server
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD wget -qO- http://127.0.0.1:8080/api/v1/health || exit 1
CMD ["node", "src/index.js"]
