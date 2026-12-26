#!/bin/sh
set -e
[ "$ACCESS_LOG" = off ] && set -- --no-access-log
# Several workers would race to create the database, so it is made before they start.
[ "${CORES:-1}" -gt 1 ] && python -c "import app"
# One worker unless given more cores, because the rate limiter counts requests in each process's memory.
exec uvicorn app:app --workers "${CORES:-1}" --host 0.0.0.0 --port "${PORT:-3000}" --no-proxy-headers "$@"
