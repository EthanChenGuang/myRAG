---
quick_id: 261128-stb
slug: scope-timing-robust
branch: quick/scope-timing-robust
base: origin/main (3f26dcaf)
status: complete
---

# Quick: scope gate p99 benchmark measures the scorer, not the runner

## Root cause
`tests/rag/scope/score.test.ts` (D-26 benchmark) took the p99 of 300 per-call **wall** times. Wall time includes the time the
thread is runnable but waiting for a core. The scorer costs about 1.1 ms per call, and a timeslice lost under load costs 4 to 15 ms.
At p99 of 300 calls, the 3rd-worst sample decides, so three preempted calls in a round are enough to fail it. Best of three rounds did
not help, because parallel harness load lasts through all three rounds. Measured on this 4-core host with 8 busy processes: the
preempted calls (about 9%) had p50 5 ms and a tail up to 15 ms, and the unpreempted calls had p99 1.3 to 1.9 ms, the same as with no load.
The scorer's cost did not change; the measurement charged the scheduler's decisions to it. Nothing about scope code was involved.

## Rejected fixes (measured, not assumed)
- **CPU time per call** (`process.threadCpuUsage`, `/proc/thread-self/schedstat`): on this kernel per-thread CPU time is tick-based.
  A 1 ms call reads 0.0 or 4.0 ms, and the thread clock stalls and then jumps. A min/CPU-based sample can therefore read 0 and
  under-report, which would weaken the guard. A first draft that used it "passed" for that reason and was discarded.
- **min(wall, process CPU)**: `process.cpuUsage` resolves here, but it counts sibling threads. With `--pool threads` and CPU-heavy test
  files in the same process, both bounds inflate (it failed at 6.7 and 8.7 ms), and the resolution is not guaranteed on other kernels.

## Fix (test only, commit ec9d1ad7)
Each call is still timed with wall time. A call during which `process.resourceUsage().involuntaryContextSwitches` changed was
preempted and is left out. That counter is exact and does not depend on the measured time, so a slow scorer is still slow in every call
the test keeps. Each round collects 300 unpreempted calls (cap 3000 calls; when fewer fit, every call counts, which is the old
unfiltered measurement). These are unchanged: the 5 ms bound (`eval/config/latency-budgets.json` `scope_gate` stage 5 ms), 300
samples, 30 warm-up calls, best of three rounds, the serial describe. The failure message names the sample used. The threshold is not
raised, nothing is skipped and nothing is retried: the filter keys on the scheduler counter, not on the result.

## Evidence (this host: 4 vCPU; load = 8 busy-loop processes, `timeout`-bounded)
| Case | Old test | New test |
| --- | --- | --- |
| A. no load, `--pool threads` | 3/3 pass | 3/3 pass, p99 1.1–1.6 ms |
| B. 8 burners, `--pool threads` | **3/3 fail** (9.05, 9.14, 9.11 ms) | 5/5 pass, p99 1.15–1.59 ms (300 clean of 314–343 calls) |
| C. 8 burners, all of `tests/rag/scope` in ONE threads pool (old and new side by side) | **2/2 fail** (9.6, 13.0 ms) | 2/2 pass, p99 1.6–2.3 ms |
| D. 8 burners, all of `tests/rag/scope`, default forks pool | **2/2 fail** (13.2, 8.1 ms) | 2/2 pass, p99 1.1–2.0 ms |

Injected scorer slowdowns, new test (each `score.ts` edit reverted afterwards; `git diff src/` empty):
| Injection | No load | 8 burners |
| --- | --- | --- |
| +4 ms busy work per call (≈5.1 ms, just over budget) | **fail** 5.50 ms | **fail** 5.18 ms |
| +3 ms busy work per call (≈4.1 ms, under budget) | pass 4.26 ms (correct) | — |
| SIMD kernel lost (plain JS `maxDot`) | borderline: 4.2–4.5 ms on this host, so within budget; old test 4/4 pass, new 3/4 pass (fail at 5.94) | **fail** 34.7 ms (fallback to all calls) |

The JS-kernel regression costs 4.2 to 4.5 ms on this host, under 5 ms, so neither test is required to catch it here. The comment in
`max-dot.ts` says 4 to 11 ms on a small host. The new test is no weaker than the old one on that case.

## Harness note
My first runs leaked the CPU burners (a `kill` of the parent left 64 busy subshells), so "unloaded" figures from those runs were
discarded. Every figure above comes from a re-run with `timeout`-bounded burners, starting from load ≈ 0.

## Checks
`npx vitest run tests/rag/scope` 7 files / 133 tests pass; `npx tsc --noEmit -p tsconfig.json` 0 errors; `npm run typecheck:new`
clean; eslint on the file clean.

## Residual
Steal time (the hypervisor descheduling the whole vCPU) is not an in-guest context switch, so the filter cannot see it. On a host with
heavy steal, wall samples can still inflate. In-guest parallel load, which is what trains 45 and 46 had, is covered.
