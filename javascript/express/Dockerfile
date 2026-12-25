FROM node:24-alpine

WORKDIR /usr/src/app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
# SQLite writes its files beside the database.
RUN chown node .
USER node

EXPOSE 3000
ENTRYPOINT ["/usr/src/app/entrypoint.sh"]
