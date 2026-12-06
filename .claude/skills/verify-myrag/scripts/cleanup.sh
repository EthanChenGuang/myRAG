#!/usr/bin/env bash
# Stop only what launch.sh started (pid files). Evidence in artifacts/verify-myrag/ is kept.
RUN="${VERIFY_RUN_DIR:-${TMPDIR:-/tmp}/verify-myrag-run}"
for n in server stub; do
  if [ -f "$RUN/$n.pid" ]; then pid=$(cat "$RUN/$n.pid"); pkill -P "$pid" 2>/dev/null; kill "$pid" 2>/dev/null && echo "stopped $n ($pid)"; rm -f "$RUN/$n.pid"; fi
done
