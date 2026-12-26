#!/bin/sh
set -e
npx prisma migrate deploy
# SQLite does not wait its turn for this, so processes starting together would fail. The database remembers it.
if [ "${CORES:-1}" -gt 1 ]; then
  echo 'PRAGMA journal_mode = WAL;' | npx prisma db execute --stdin --schema prisma/schema.prisma
fi
exec node server.js
