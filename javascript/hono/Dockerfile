FROM oven/bun:1-alpine

ENV NODE_ENV=production
# Bun sends 256 requests at once unless told otherwise, which would hold up GET /wait.
ENV BUN_CONFIG_MAX_HTTP_REQUESTS=4096
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY . .

# SQLite writes its files beside the database.
RUN chown bun .
USER bun

EXPOSE 3000
CMD ["bun", "src/index.js"]
