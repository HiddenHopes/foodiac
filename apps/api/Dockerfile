# Foodiac API — production image (works on Render / Koyeb / Fly free tiers)
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# prisma.config.ts reads DATABASE_URL; generate doesn't connect, so a placeholder is fine at build time
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npx prisma generate && npx tsc

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm install --no-save prisma@7.10.1 dotenv
COPY --from=build /app/dist ./dist
COPY prisma ./prisma
COPY prisma.config.ts ./
EXPOSE 4000
# Apply pending migrations, then start
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
