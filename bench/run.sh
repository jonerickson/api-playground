#!/bin/sh
# Needs Docker with at least 8 cores, and Node 20 or later. Leave the machine alone while it runs.
#
# Takes about 105 minutes for 13 APIs, or 8 minutes each: 3 minutes on the eight scenarios, 1 warming up,
# 3 on 1, 2 and 4 cores, and 1 on starting up and on 1 to 512 clients.
#
# To measure only some:   APIS=go-gin,java-spring OUTPUT=/tmp/some.json ./bench/run.sh
# To run beside another:  BENCH_PROJECT=mine BENCH_PORT_OFFSET=2000 ./bench/run.sh
# For a quick trial, shorten SECONDS_PER_RUN, RUNS, STARTS, FIRST_WARM_UP_SECONDS, WARM_UP_SECONDS, RAMP_SECONDS,
# RAMP_WARM_UP_SECONDS, CORES_SECONDS or CORES_WARM_UP_SECONDS. The results are then no good for comparing.
exec node "$(dirname "$0")/run.mjs"
