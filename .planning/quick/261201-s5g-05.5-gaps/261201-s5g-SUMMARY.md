---
quick_id: 261201-s5g
slug: 05.5-gaps
status: complete
base: 2b41c5cc (origin/ci/merge-train-58)
branch: quick/05.5-gaps
completed: 2026-12-01
key-files:
  modified:
    - src/components/ui/chat-message.tsx
    - vitest.config.ts
    - src/app/api/documents/[id]/original/route.ts
  added:
    - tests/ui/text-part-renderer-hooks.test.ts
    - tests/ui/vitest-timezone.test.ts
  tests-changed:
    - tests/rag/source-links/original-route.test.ts
    - tests/rag/source-links/open-canary.test.ts
---

# Quick 261201-s5g: Phase 05.5 deferred gaps

Branch `quick/05.5-gaps`, cut from `origin/ci/merge-train-58` @ `2b41c5cc`. Nothing was pushed to train 58. These fixes go into the next train.

## Commits

| Item | RED | Fix |
| --- | --- | --- |
| 1. TextPartRenderer hook order | `829ec1c5` | `c2851172` |
| 2. vitest TZ pin | `829ec1c5` | `acc50970` |
| 3. WR-01 refusal Location | `afb70fb3` | `450b35c1` |
| 3. WR-02 tenant batch cap | not fixed (reason below) | n/a |

## 1. TextPartRenderer rules-of-hooks (05.5-10 Deferred)

- **Cause.** `TextPartRenderer` in `src/components/ui/chat-message.tsx` returned `null` for brace-only text before it called `useMemo`. A text part whose content changed between brace-only and real text would call a different number of hooks between renders.
- **Lint.** The repo's ESLint rule (`react-hooks/rules-of-hooks`: error) already reports it at line 2679. No gate enforced it, because the file has 26 other, older hook findings, and `.eslintignore` (`**/*`) is a leftover that does not apply under flat config.
- **RED test.** `tests/ui/text-part-renderer-hooks.test.ts` runs ESLint on the file through its API and fails on any `rules-of-hooks` message inside the `TextPartRenderer` span. Before the fix it failed on an assertion, reporting 1 message.
- **Fix.** The brace check is now stored in `bracesOnly` and applied after `useMemo`. Both `cleanToolCallMetadata` and `renderCitationMarkers` are pure, so running them for brace-only text has no side effect. Brace-only text still renders `null`, and every other output is unchanged.
- **Lint count.** `chat-message.tsx` went from 133 to 132 errors. Its warning count did not change.

## 2. vitest timezone (05.5-02 Deferred)

- **RED test.** `tests/ui/vitest-timezone.test.ts` asserts that `TZ`, the resolved `Intl` zone and the offset are UTC, and that a 23:30Z date formats as `3/1/2025`. It failed under `TZ=Pacific/Kiritimati`.
- **Fix.** `vitest.config.ts` sets `process.env.TZ = 'UTC'`, which forked workers inherit, and `test.env.TZ = 'UTC'`.
- **Proof.** With `TZ=Pacific/Kiritimati` on the old config, three baselines failed: `source-links-off-identity` (sources panel) and two in `source-version-also-in`. With the pin, those baselines pass along with the tests in all 11 `tests/rag/source-links/` files.

## 3. Code-review warnings (05.5-REVIEW.md, recorded in STATE on exec/05.5-12)

### WR-01: fixed

- **Problem.** `refuse()` built `Location` from `new URL('/source-unavailable', request.url)`, so a forwarded `Host` could point the refusal redirect at another origin.
- **Fix.** `Location` is now the relative `/source-unavailable` (RFC 9110 allows a relative reference). The browser resolves it against the URL it actually requested, so no header can move it to another origin.
- **Why not the suggested `NEXT_PUBLIC_SITE_URL`.** That would add a dependency on a variable that may be unset, and throwing would turn every refusal into a 500.
- **What stays the same.** Every refusal still gets one status (303), one `Location`, the same headers and an empty body. The successful 302 to the signed URL is unchanged. `refuse()` no longer takes the request.
- **Tests.** A new WR-01 case in `original-route.test.ts` sends a forged host. The expected `Location` in both route tests is now the relative path, and those tests failed before the fix.

### WR-02: not fixed, by decision

- **Why the cap stays.** `MAX_TENANTS_PER_CALL = 5` bounds the database work one availability POST can cause. Each tenant bucket runs tenant scope resolution, a membership check and an access query. Without the cap, one 100-id request could fan out to 100 tenants.
- **It cannot leak or grant.** Over the cap it can only under-report: those ids get no link. It never grants access and never reveals other tenants' ids.
- **Real traffic does not reach it.** The ids of one chat message come from one retrieval scope, so one tenant. No real message carries ids from more than five tenants.
- **A partial-result flag would hurt.** It would tell a prober that the ids span several tenants, against the D-15 non-enumeration rule.
- **Cost of keeping it.** Nothing to do now. If cross-tenant answers ever exist (Phase 7 federation), revisit the cap there.

## 4. Switch off: byte-identical

- **Open route.** With `NEXT_PUBLIC_RAG_SOURCE_LINKS` off, the route still answers 404 before `refuse()` can run. WR-01 only affects switch-on refusals.
- **Rendering.** The `TextPartRenderer` change does not change rendered output whether the switch is on or off. `tests/ui/source-links-off-identity.test.ts` and `source-version-also-in.test.ts` (off baselines) pass.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors (rerun at 684441e0, 2026-12-01).
- `npm run typecheck:new`: no Phase 1 type errors, 0 legacy diagnostics ignored.
- ESLint (`--no-ignore`) on the changed files: no new findings, and `chat-message.tsx` has one fewer error than at base.
- vitest, targeted: the new tests, all of `tests/rag/source-links/` (11 files, 283 tests) and the `tests/ui` source and panel files (11 files, 176 tests, also under `TZ=Pacific/Kiritimati`). All pass.
- Full `npx vitest run`, because the test setup changed: see "Full suite" below.
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `scripts/ci/check-language-literals.mjs`, `scripts/ci/check-settings-classification.mjs`, `scripts/ci/check-zod-isolation.mjs`: all exit 0.
- `node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261201-s5g-05.5-gaps`: PASS.

## Full suite

`TZ=UTC npx vitest run` at 684441e0 (2026-12-01, after `npm ci --ignore-scripts`, with the Python envs set up the same way as the pr-smoke `ts-vitest` job: `uv sync --directory rag-sidecar --locked --extra chunking --extra preflight`, `uv sync --directory eval --locked --all-extras`, `scripts/ci/fill-tiktoken-cache.py`):

- Files: 1025 passed, 0 failed, 4 skipped (1029).
- Tests: 19119 passed, 0 failed, 177 skipped (19296). Duration 1401 s.

The first run, before the Python envs were synced, had 1 failed file: `tests/rag/embeddings/finetune-probe-parity.test.ts` (`ModuleNotFoundError: numpy`, then `regex`, from `uv run --frozen --directory eval`). That is an environment gap, not a regression. The branch touches nothing under `eval/` or `tests/rag/embeddings/`, and the file passes once the envs are synced as CI does.

The 177 skips are not passes:

| Gate | Tests | Files |
| --- | --- | --- |
| Environment: no `QDRANT_URL` / `WEAVIATE_URL` (external vector backends) | 42 | `backend-conformance/qdrant` (20), `weaviate` (20), `lexical-params-parity` ranking level (2) |
| Environment: `RAG_CANARY_BACKENDS` unset, so only pgvector runs (external-backend and backend-specific cases) | 119 | `tests/rag/canary/*` (12 files) |
| Configuration matrix: `runIf` on the default pipeline (`legacy` here) | 7 | `characterize-chat` (1), `characterize-defaults` (3), `characterize-embed` (1), `characterize-voice` (2) |
| Configuration matrix: write-only cases on read-only routes | 8 | `terminology-routes` |
| Unconditional `test.skip` already on the base | 1 | `ingest/advance-outcomes` ("does not publish when needs_review and the merged parse has no text") |

## Design skills

| Skill | Outcome |
| --- | --- |
| frontend-design | n/a: no new interface, and the hook reorder changes no markup or style |
| Impeccable | n/a: no visual change to critique |
| web-design-guidelines | none: the diff hunk in `chat-message.tsx` touches no markup, class or attribute, so there are no findings |

## Deferred

- `chat-message.tsx` still has 26 older rules-of-hooks findings, in `Tooltip`, `ToolInvocation` and other components. They are outside this task's scope. Fixing them would let `npm run lint` gate that rule.
- `.eslintignore` (`**/*`) is ignored by ESLint 9 flat config, so it is dead. Removing it is left to the owner.
- 05.5-REVIEW.md IN-01 (`signOriginal` exported from `@/lib/rag`) and IN-02 (homogenized availability failures) were not part of this task.

## Operator actions

None.
