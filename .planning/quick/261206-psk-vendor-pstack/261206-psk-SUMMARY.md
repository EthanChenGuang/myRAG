---
quick_id: 261206-psk
slug: vendor-pstack
branch: exec/quick-vendor-pstack
status: complete
---

# Quick 261206-psk: vendor pstack skills for Claude Code

Owner decision (orchestrator session): vendor the pstack skills from cursor/plugins so every cloud session has them (cloud sessions do not install plugins).

## What changed

- `.claude/vendor/pstack/`: byte-identical copy of `cursor/plugins` `harness/pstack/claude-code/` at `ab87fbc2134ca71833bfb23e44ac4cb398960053` (pstack 0.15.51, MIT, LICENSE kept). 629 files, 6,172,185 bytes (8.1 MB on disk). Git tree id `345e9e6a7408d5ef3c5467b141ca678be1854231` equals upstream's tree id for that path.
- `.claude/vendor/pstack.sha256`: sha256 manifest of the 629 files (`sha256sum -c` passes).
- `.claude/vendor/PSTACK.md`: pin file (source, commit, version, tree id, manifest), `<pstack>` = `.claude/vendor/pstack/`, the plugin double-listing note and the update procedure.
- `.claude/skills/<name>`: 60 relative symlinks to `../vendor/pstack/skills/<name>`; `.claude/agents/poteto-agent.md` and `comment-sicko.md` symlinks (the harness ships both for Claude Code). No name clash with existing skills or agents.
- `eslint.config.mjs`: ignores `.claude/vendor/**` (ESLint 9 lints dot folders; the vendored scripts gave 10 errors, 66 warnings).
- `.vercelignore`: `/.claude/vendor/`.
- Unchanged: `.claude/settings.json` (`pstack@cursor-plugins` still enabled; a local user with the plugin installed sees each skill twice), `.claude/rules/pstack-models.md`.

## Commits

- d8206aa2 vendor tree, manifest, pin file
- 0fd77738 skill and agent symlinks
- 950ca7a3 ESLint ignore and .vercelignore

## Verification / gates run

- `diff -r` upstream vs vendored: identical; tree id match after commit.
- Fresh `claude -p` (2.1.337) init event: 59/60 pstack skills in `slash_commands` and `skills`, agents `poteto-agent` and `comment-sicko` listed. The 60th, `typescript-best-practices`, has `paths: ["**/*.ts","**/*.tsx"]` (conditional skill), so it appears only once a matching file is touched: upstream behaviour.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors (`--listFilesOnly` includes no `.claude/` file).
- `npm run typecheck:new`: ok.
- `npx eslint .claude/vendor`: all files ignored.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`, `check-zod-isolation`, `check-vercel-ignore-imports`, `check-identifier-domain-words`, `check-migration-numbers`: ok.
- vitest includes only `tests/**/*.test.ts`: vendored tests not collected. No vitest run needed (no code changed).

## Deviations

- Added `.vercelignore` entry (not in the brief) so 6 MB of agent tooling is not uploaded with deploys.

## Deferred

- `npm run lint` (`eslint .`) already fails on main because of `.claude/hooks/*` (638 errors); not touched.
- `poteto-agent.md` has a Cursor model slug in `model:`; callers must pass `model`/`effort` (documented in PSTACK.md, per the harness doc).
