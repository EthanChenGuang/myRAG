---
quick_id: 261128-qph
mode: quick
---

# Quick 261128-qph: scope Next build file tracing

Goal: remove the Turbopack warning "Dynamic filesystem access causes tracing of the whole project" (4 sites in
`src/lib/rag/v2/tuning-params.ts`, `src/lib/rag/feedback-loop/config.ts`, `src/lib/rag/lang/confidence.ts`) without
changing behaviour.

## Task 1: fixed-path reads + exact tracing includes
- files: the three modules, `next.config.js`
- action: option (b). Static JSON imports were rejected: the dup-cluster file may be absent (ENOENT is the normal state),
  the mining loader reports the sha256 of the file bytes, and every loader takes a test/CLI path override. Default reads
  become `readFileSync(path.join(process.cwd(), '<dir>', ..., '<file>.json'))` literals; override reads carry
  `/*turbopackIgnore: true*/`. `outputFileTracingIncludes['/**/*']` lists the three JSON files.
- verify: `next build` on a pruned tree (`.vercelignore` paths removed) before/after; warning count 4 -> 0; nft counts; configs
  in nft.

## Task 2: test
- files: `tests/rag/static-config-reads.test.ts`
- verify: `npx vitest run tests/rag/static-config-reads.test.ts` plus the existing loader suites; `npm run typecheck:new`;
  `node scripts/ci/check-vercel-ignore-imports.mjs`.
