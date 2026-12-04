import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

// Defaults-equal proof for the section outline pre-pass (RAG_SECTION_OUTLINES) and the section path fit (RAG_SECTION_PATH_FIT).
//
// tests/fixtures/lang/chunk-legacy-snapshot.json holds the sha256 of every chunker's output for every ingest fixture, recorded on main
// before either switch existed. With both switches unset, and with both set to their default strings, every digest must equal it. A
// difference here is a defect of the change that caused it: do not re-record the snapshot or drop a key to make this test pass.

const REPO_ROOT = process.cwd();
const SNAPSHOT = (
  JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'tests/fixtures/lang/chunk-legacy-snapshot.json'), 'utf8')) as { digests: Record<string, string> }
).digests;
const TEXT_DIR = path.join(REPO_ROOT, 'eval/fixtures/ingest/text');
const RECORDED_DIR = path.join(REPO_ROOT, 'eval/fixtures/ingest/recorded');
const BUDGETS = [512, 64, 24] as const;
const DEFAULTS = { RAG_SECTION_OUTLINES: '', RAG_SECTION_PATH_FIT: 'false' } as const;

for (const name of Object.keys(DEFAULTS)) delete process.env[name];
process.env.OPENAI_API_KEY ||= 'placeholder-openai-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'placeholder-service-role-key';
process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://127.0.0.1:9';

const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function fixtureSources(): Array<{ name: string; markdown: string }> {
  const sources: Array<{ name: string; markdown: string }> = [];
  for (const file of fs.readdirSync(TEXT_DIR).filter((entry) => entry.endsWith('.md')).sort()) {
    sources.push({ name: `text/${file}`, markdown: fs.readFileSync(path.join(TEXT_DIR, file), 'utf8') });
  }
  for (const file of fs.readdirSync(RECORDED_DIR).filter((entry) => entry.endsWith('.parse.json')).sort()) {
    const parsed = JSON.parse(fs.readFileSync(path.join(RECORDED_DIR, file), 'utf8')) as { markdown?: string };
    if (typeof parsed.markdown === 'string' && parsed.markdown.trim() !== '') sources.push({ name: `recorded/${file}`, markdown: parsed.markdown });
  }
  return sources;
}

/** The snapshot's digests, computed with `fit` handed to every chunker and to the parent-child cut (undefined: the argument is not passed). */
async function digests(fit: boolean | undefined): Promise<Record<string, string>> {
  const { CHUNKERS } = await import('@/lib/rag/ingest/chunkers');
  const { chunkParentChild } = await import('@/lib/rag/ingest/chunkers/parent-child');
  const { legacyBlockSplitter } = await import('@/lib/rag/lang/sentences');
  type ChunkerConfig = import('@/lib/rag/ingest/chunkers').ChunkerConfig;
  const profiles = (
    JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'config/rag/processing-profiles.json'), 'utf8')) as {
      profiles: Array<{ doc_type: string; chunker: ChunkerConfig }>;
    }
  ).profiles;
  const seen = new Set<string>();
  const chunkers = profiles.filter((profile) => {
    if (seen.has(profile.chunker.kind) || profile.chunker.kind === 'image_caption') return false;
    seen.add(profile.chunker.kind);
    return true;
  });
  const out: Record<string, string> = {};
  for (const source of fixtureSources()) {
    for (const { doc_type: docType, chunker } of chunkers) {
      for (const maxTokens of BUDGETS) {
        const config: ChunkerConfig = {
          ...chunker,
          max_tokens: maxTokens,
          overlap_tokens: Math.min(chunker.overlap_tokens, Math.floor(maxTokens / 4)),
          min_chunk_tokens: Math.min(chunker.min_chunk_tokens, Math.floor(maxTokens / 4)),
        };
        const run = CHUNKERS[chunker.kind];
        if (!run) continue;
        out[`${source.name}|${docType}|${maxTokens}`] = digest(fit === undefined ? run(source.markdown, config) : run(source.markdown, config, undefined, fit));
      }
      for (const parentMode of ['none', 'structure', 'fixed'] as const) {
        const profile = { childTokens: 48, parentMode, parentTokens: parentMode === 'none' ? null : 160 };
        const result =
          fit === undefined
            ? chunkParentChild(source.markdown, profile, chunker)
            : chunkParentChild(source.markdown, profile, chunker, legacyBlockSplitter, { sectionPathFit: fit }, null);
        out[`${source.name}|${docType}|parent-child:${parentMode}`] = digest(result);
      }
    }
  }
  return out;
}

describe('defaults equal: section outlines and section path fit', () => {
  test('unset and set to the default strings, both switches read as off', async () => {
    const { loadIngestConfig } = await import('@/lib/rag/ingest/config');
    for (const env of [{}, { ...DEFAULTS }]) {
      const config = loadIngestConfig(env);
      assert.equal(config.sectionOutlinesPath, '');
      assert.equal(config.sectionPathFit, false);
    }
    assert.equal(loadIngestConfig({ RAG_SECTION_PATH_FIT: 'true' }).sectionPathFit, true);
  });

  test('the eval env pins the defaults and no default proposal asks for a re-chunk dry run', async () => {
    const pinned = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'eval/config/rag-eval-env.json'), 'utf8')) as Record<string, string>;
    for (const [name, value] of Object.entries(DEFAULTS)) assert.equal(pinned[name], value, name);
    const { rechunkDryRunKeys } = await import('@/lib/rag/ingest/fingerprint');
    assert.deepEqual(rechunkDryRunKeys({ ...DEFAULTS }), []);
    assert.deepEqual(rechunkDryRunKeys({ RAG_SECTION_PATH_FIT: 'true' }), ['RAG_SECTION_PATH_FIT']);
  });

  test('every chunker output equals the snapshot recorded on main, with the switches unset and explicitly off', { timeout: 600_000 }, async () => {
    const unset = await digests(undefined);
    assert.ok(Object.keys(unset).length > 100, `computed ${Object.keys(unset).length} digests`);
    assert.deepEqual(unset, SNAPSHOT);
    assert.deepEqual(await digests(false), SNAPSHOT);
  });

  test('RAG_SECTION_PATH_FIT=true changes only keys whose old output left almost no room for content', { timeout: 600_000 }, async () => {
    const on = await digests(true);
    const changed = Object.keys(SNAPSHOT).filter((key) => on[key] !== SNAPSHOT[key]);
    assert.ok(changed.length > 0, 'the switch changes at least one fixture');
    assert.ok(changed.length < Object.keys(SNAPSHOT).length / 4, `${changed.length} keys changed`);
    assert.ok(changed.every((key) => !key.endsWith('|512')), 'no 512-token key changes');
  });
});
