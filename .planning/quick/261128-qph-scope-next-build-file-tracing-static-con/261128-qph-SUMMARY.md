---
quick_id: 261128-qph
status: complete
branch: quick/trace-scope
base: 1e18d2a6ec2cdc055f2f4c7f4c8fac423097f470
code_commit: 32ada65a
---

# Quick 261128-qph: scope Next build file tracing — SUMMARY

## Change
- `src/lib/rag/v2/tuning-params.ts`, `src/lib/rag/feedback-loop/config.ts`, `src/lib/rag/lang/confidence.ts`: the default
  read now calls `readFileSync(path.join(process.cwd(), '<dir>', …, '<file>.json'))` with literal segments. The test/CLI
  override read (`setDupClusterParamsForTests`, `loadFeedbackMiningConfig(file)`, `loadLanguageConfidenceCalibration(file)`)
  carries `/*turbopackIgnore: true*/`. Behaviour is the same: a missing dup-cluster file is still `null`, the mining
  sha256 still covers the file bytes, the confidence cache key is still the resolved path, overrides still work.
- `next.config.js`: `outputFileTracingIncludes['/**/*']` lists the three JSON files.
- Option (a), static JSON imports, was not used. The dup-cluster file can be absent (ENOENT is the normal state), the mining
  report hashes the raw bytes, and all three loaders accept a path override.
- New test `tests/rag/static-config-reads.test.ts`: each default read equals the explicit-path read, and a source check
  that every `readFileSync(` in the three modules is fixed-path or `turbopackIgnore`.

## Evidence (`next build`, Next 16.4.6 Turbopack, tree with `.vercelignore` paths removed, placeholder Supabase env)
| | before (1e18d2a6) | after |
|---|---|---|
| "Dynamic filesystem access causes tracing of the whole project" | 4 (feedback-loop/config.ts:164, lang/confidence.ts:62, tuning-params.ts:151 and :154) | 0 (no warnings at all) |
| build exit | 0 | 0 |
| `.next/server` size | 284.6 MB | 201.4 MB |
| traced entries summed over 266 `.nft.json` | 1,090,671 | 312,012 |
| largest single `.nft.json` | 5,805 files | 1,930 files |
| unique traced files | 8,915 | 5,064 |
| unique `src/` files traced | 1,307 | 10 (`src/lib/rag/ingest/backfill*`, existing traces) |
| `/api/chat` function trace | 5,378 files, 95.2 MB, 24 `public/` files | 1,503 files, 36.7 MB, 0 `public/` files |
| `/api/rag/retrieval/[traceId]/signal` | 5,358 files, 94.3 MB | 1,483 files, 35.8 MB |
| `/api/internal/voice-rag` | 5,359 files, 94.3 MB | 1,484 files, 35.8 MB |

- Configs in the traced output: each of the three JSON files is listed in 263 of 266 `.nft.json` files after the change
  (201 before), including the chat, signal and voice-rag routes.
- Isolated function check: only the 1,482 files in the signal route's `.nft.json` were copied into an empty directory.
  The compiled route module loads there, and all three configs read from `process.cwd()` at the paths the code uses.
- Audit of the other fs reads in `src/`: the whole-project trace was not hiding any other app-route dependency. The
  detector and parse-routing defaults are static JSON imports (bundled). `.env.local` and `scripts/config-ui` reads were
  never deployed. The language-baseline, config-gate check, finetune and `*-cli` reads are CLI-only.

## Checks
- `npx tsc --noEmit -p tsconfig.json` (after `next typegen`): 0 errors.
- `npm run typecheck:new`: no errors.
- `node scripts/ci/check-vercel-ignore-imports.mjs`: ok (1344 files).
- vitest: `tests/rag/static-config-reads.test.ts` passes 4/4. The existing loader suites (tuning-params, lang-confidence,
  feedback-loop config/mining/retrieval-log-confidence, dedupe) pass 96/96.
- eslint on the touched files: no new findings. The `no-empty` error at `next.config.js:7` and the unused-arg warning at
  `tuning-params.ts:53` were already there.
- `npm ci --ignore-scripts`: ran without being refused.
