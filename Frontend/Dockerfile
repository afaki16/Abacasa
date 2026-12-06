# Web (Nuxt SPA, ssr:false) — Nitro sunucusu statik dosyaları ve güvenlik başlıklarını (CSP vb.) verir.
# API adresi derleme anında gömülür (CSP connect-src ve axios baseURL): --build-arg API_BASE_URL=...
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
ARG API_BASE_URL
ENV API_BASE_URL=${API_BASE_URL}
RUN test -n "$API_BASE_URL" && npx nuxt prepare && npm run build \
 && ! grep -rq "@vite/client" .output/public

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
COPY --from=build --chown=1000:1000 /src/.output ./
USER 1000:1000
EXPOSE 3000
CMD ["node", "server/index.mjs"]
