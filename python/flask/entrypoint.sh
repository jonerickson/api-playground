#!/bin/sh
set -e
python init_db.py
[ "$ACCESS_LOG" = off ] || set -- --access-logfile -
# One worker, because the rate limiter counts requests in this process's memory.
exec gunicorn --workers 1 --threads 8 --bind "0.0.0.0:${PORT:-3000}" "$@" app:app
