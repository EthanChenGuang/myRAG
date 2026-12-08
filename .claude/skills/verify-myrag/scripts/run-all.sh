#!/usr/bin/env bash
# Run every suite on every device in the foreground, one suite/device shard at a time (each under ~10 min).
# VERIFY_DEVICES (default "desktop pixel7 iphone15"). Exit 1 if any check failed.
# VERIFY_BASE_URL=https://... VERIFY_READONLY=1 runs only the read-only page suite (no stubs, no writes).
cd "$(dirname "$0")"; rc=0
DEVICES="${VERIFY_DEVICES:-desktop pixel7 iphone15}"
SUITES="pages.cjs chat-composer.cjs shell.cjs embed.cjs"
[ "${VERIFY_READONLY:-}" = 1 ] && SUITES="${VERIFY_READONLY_SUITES:-pages.cjs}"
for d in $DEVICES; do
  for s in $SUITES; do echo "== $d $s"; VERIFY_DEVICE=$d timeout 590 node "$s" || rc=1; done
done
node summarize.cjs
exit $rc
