FROM oven/bun:1-alpine

ENV NODE_ENV=production
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY . .

# SQLite writes its files beside the database.
RUN chown bun .
USER bun

EXPOSE 3000
CMD ["bun", "src/index.js"]
