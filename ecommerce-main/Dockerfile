# Production image for the NestJS API. Render builds this on every deploy;
# `docker compose --profile api up --build` runs the same image locally.
#
# Debian slim rather than Alpine: bcrypt ships a prebuilt binary for glibc only.

FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:26-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 3000
# Migrations run on startup when DB_MIGRATIONS_RUN=true (set on Render).
CMD ["node", "dist/main.js"]
