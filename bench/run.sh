#!/bin/sh
# Needs Docker and Node 20 or later. Takes about 25 minutes; leave the machine alone while it runs.
exec node "$(dirname "$0")/run.mjs"
