# Vendored pstack skills (Claude Code)

pstack is vendored here so every Claude Code session, cloud sessions included, has its skills without installing the plugin. **Do not edit files under `.claude/vendor/pstack/`**: they are byte-identical to upstream.

| Field | Value |
|-------|-------|
| Source | https://github.com/cursor/plugins |
| Commit | `ab87fbc2134ca71833bfb23e44ac4cb398960053` |
| Upstream path | `harness/pstack/claude-code/` (the generated Claude Code tree, not the Cursor source `pstack/`) |
| Version | pstack `0.15.51` (`plugin.json`) |
| License | MIT, `.claude/vendor/pstack/LICENSE` |
| Git tree id | `345e9e6a7408d5ef3c5467b141ca678be1854231` (`git rev-parse HEAD:.claude/vendor/pstack` must print this; it equals upstream `git rev-parse ab87fbc:harness/pstack/claude-code`) |
| Manifest | `.claude/vendor/pstack.sha256`, 629 files, about 6.2 MB (`sha256sum` of the manifest: `70a1a0a086c60a5b1b1931b5491fa66370fcded494255e0b711a383bed3b35ff`) |

## Layout

- `<pstack>` is **`.claude/vendor/pstack/`**. Every pstack skill and `docs/harness/claude-code.md` mean this folder when they say `<pstack>` (it holds `skills/`, `docs/`, `agents/`, `README.md`). Read `<pstack>/docs/harness/claude-code.md` once per session before running a pstack skill.
- `.claude/skills/<name>` is a relative symlink to `../vendor/pstack/skills/<name>` for each of the 60 skills, so Claude Code discovers them as project skills. All but `setup-pstack` set `disable-model-invocation: true`: you start them by typing `/<name>` (for example `/poteto-mode`).
- `.claude/agents/poteto-agent.md` and `.claude/agents/comment-sicko.md` are symlinks to `../vendor/pstack/agents/`. As project agents their `subagent_type` is `poteto-agent` / `comment-sicko`, not the plugin form `pstack:poteto-agent` that the harness doc names; use the bare name. `poteto-agent.md` carries a Cursor model slug in `model:`, so pass `model` and `effort` on every `Agent` call that spawns it (harness doc, Subagent fields).
- Role models: `.claude/rules/pstack-models.md` (project rule, kept as is).
- No existing `.claude/skills/*` or `.claude/agents/*` name clashes with a pstack name.

## Exclusions

The vendored scripts include TypeScript with their own `package.json` and `bun.lock` (`poteto-mode/scripts`, `statechart/scripts`). The root `tsconfig.json` does not pick them up (TypeScript wildcards skip dot folders), vitest only includes `tests/**`, `eslint.config.mjs` ignores `.claude/vendor/**`, and `.vercelignore` drops `/.claude/vendor/`. Do not install their dependencies in the repository.

## Plugin double listing

`.claude/settings.json` still enables `pstack@cursor-plugins` (marketplace `cursor/plugins`). A local user who also installs that plugin sees each skill twice: the plugin copy as `/pstack:<name>` and the vendored copy as `/<name>`. Both are the same text when the versions match; prefer the vendored one, or uninstall the plugin locally.

## Update procedure

1. `git clone https://github.com/cursor/plugins && cd plugins && git checkout <new commit>`; read `harness/pstack/README.md` and `pstack/docs/harness/claude-code.md` for layout changes.
2. From the repository root: `rm -rf .claude/vendor/pstack && cp -a <plugins>/harness/pstack/claude-code .claude/vendor/pstack`, then `diff -r <plugins>/harness/pstack/claude-code .claude/vendor/pstack` (must be empty).
3. Re-sync the symlinks: remove `.claude/skills/<name>` and `.claude/agents/<name>.md` links whose target is gone; for each new `skills/<name>` or `agents/<name>.md`, stop if a non-symlink entry of that name exists, else `ln -s ../vendor/pstack/skills/<name> .claude/skills/<name>` (agents likewise).
4. Regenerate the manifest: `cd .claude/vendor && find pstack -type f | LC_ALL=C sort | xargs sha256sum > pstack.sha256`; verify with `sha256sum -c --quiet pstack.sha256`.
5. Update the commit, version, tree id, file count, size and manifest hash in this file; after committing, check `git rev-parse HEAD:.claude/vendor/pstack` against `git rev-parse <commit>:harness/pstack/claude-code` upstream.
6. Run `npx tsc --noEmit -p tsconfig.json`, `npx eslint .claude` (vendor ignored) and `node scripts/ci/check-language-literals.mjs`, then commit.
