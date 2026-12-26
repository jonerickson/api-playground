#!/bin/sh
set -e
python init_db.py
[ "$ACCESS_LOG" = off ] || set -- --access-logfile -
# One worker unless given more cores, because the rate limiter counts requests in each process's memory.
exec gunicorn --workers "${CORES:-1}" --threads 8 --bind "0.0.0.0:${PORT:-3000}" "$@" app:app
