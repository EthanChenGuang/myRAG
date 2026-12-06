#!/usr/bin/env bash
# Run every suite in the foreground, one at a time (each under ~5 min). Exit 1 if any check failed.
# VERIFY_BASE_URL=https://… VERIFY_READONLY=1 runs only the read-only signed-out page suite (no stubs, no writes).
cd "$(dirname "$0")"; rc=0
if [ "${VERIFY_READONLY:-}" = 1 ]; then VERIFY_SUITE=pages-readonly node pages.cjs || rc=1; exit $rc; fi
for s in pages.cjs chat-composer.cjs shell.cjs embed.cjs; do echo "== $s"; timeout 590 node "$s" || rc=1; done
node summarize.cjs
exit $rc
