#!/bin/sh
set -e
[ "$ACCESS_LOG" = off ] && set -- --no-access-log
# One worker, because the rate limiter counts requests in this process's memory.
exec uvicorn app:app --host 0.0.0.0 --port "${PORT:-3000}" --no-proxy-headers "$@"
