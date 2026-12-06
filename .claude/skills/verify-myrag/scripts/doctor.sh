#!/usr/bin/env bash
# Read-only: is the instance worth driving? Checks the server and stub we started, and the build's Supabase URL.
PORT="${VERIFY_PORT:-3100}"; STUB="${STUB_SUPABASE_PORT:-54399}"; RUN="${VERIFY_RUN_DIR:-${TMPDIR:-/tmp}/verify-myrag-run}"
ok=1
for n in server stub; do
  if [ -f "$RUN/$n.pid" ] && kill -0 "$(cat "$RUN/$n.pid")" 2>/dev/null; then echo "ok   $n pid $(cat "$RUN/$n.pid")"; else echo "FAIL $n not running (no live pid in $RUN)"; ok=0; fi
done
code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/"); [ "$code" = 200 ] && echo "ok   GET / -> 200" || { echo "FAIL GET / -> $code"; ok=0; }
curl -s -m 3 --retry 3 --retry-connrefused "http://127.0.0.1:$STUB/__stub/log" > /dev/null && echo "ok   stub answers on $STUB" || { echo "FAIL stub not answering on $STUB"; ok=0; }
ROOT="${VERIFY_APP_ROOT:-$(cd "$(dirname "$0")/../../../.." && pwd)}"
if grep -rqs "127.0.0.1:$STUB" "$ROOT/.next/static" ; then echo "ok   build points at the stub Supabase"; else echo "FAIL build does not reference 127.0.0.1:$STUB (built against another project? rebuild with launch.sh)"; ok=0; fi
echo "build id: $(cat "$ROOT/.next/BUILD_ID" 2>/dev/null)  commit: $(git -C "$ROOT" rev-parse --short HEAD)"
[ $ok = 1 ]
