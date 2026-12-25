#!/bin/sh
set -e
# Laravel leaves requests out of production logs unless asked.
[ "$ACCESS_LOG" = off ] || export LOG_LEVEL=info,laravel::request=debug
api migrate --force
exec api
