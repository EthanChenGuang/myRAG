import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NextRequest } from 'next/server';
import type { InProcessEval } from '../../eval/harness/run-eval.mts';
import type { FakeEdgeCall } from '../../eval/harness/fake-edge.mts';

// Phase 8 stage 1 (PYR-01, D-31): one fixture item served once by TS v2 and once with the Python retrieval core behind the eval-only
// seam; the two traces must be equal exactly (D-16), apart from the python_runtime stage marker. Since plan 08-20 (PYR-04) the Python
// arm reaches the core through the real contract: a token minted from the request's scope and POST /v1/retrieve on the production app.
// Shared by the tests/eval-python-arm-*.test.ts files, split so the vitest shards run them in parallel.

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
export const FULL_GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
export const V2_ALL_OFF_PATH = path.join(REPO_ROOT, 'eval/config/runs/v2-all-off.json');
// The tracer item, one zh item, one item with a document filter (plan 08-04) and one asking for all versions, which TS ignores
// while RAG_VERSION_SCOPE is off (search detail versions_ignored).
export const ARM_ITEM_IDS = ['en-general-001', 'zh-general-001', 'en-selective-filter-001', 'en-general-007'] as const;
export const IGNORED_VERSIONS_ITEM_ID = 'en-general-007';
export const ROUTE_PATH = '/api/internal/rag/run';
export const TRACER_ITEM_ID = 'en-general-001';
export const TRACER_QUESTION = 'What is the refund window for annual plans?';
export const PYTHON_RUNTIME = 'python_runtime';

export interface Trace {
  item_id?: string;
  candidates: unknown[];
  kept: unknown[];
  refused: boolean;
  refusal?: unknown;
  context: string;
  used_documents: unknown[];
  stage_status: Record<string, string>;
  stage_counts?: Record<string, Record<string, number>>;
  retrieval_strategy: string;
}

export function tracerRequest(prepared: InProcessEval): NextRequest {
  return new NextRequest(`http://localhost${ROUTE_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rag-eval-secret': prepared.secret },
    body: JSON.stringify({
      schema_version: 1,
      query: TRACER_QUESTION,
      rag_mode: 'strict',
      web_search: false,
      options: {},
      item_id: TRACER_ITEM_ID,
    }),
  });
}

export interface GoldenLine {
  id: string;
  question: string;
  conversation?: unknown[];
  retrieval_filters?: Record<string, unknown>;
}

export const goldenLines: Map<string, { raw: string; item: GoldenLine }> = new Map(
  fs
    .readFileSync(FULL_GOLDEN_PATH, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const item = JSON.parse(line) as GoldenLine;
      return [item.id, { raw: line, item }] as const;
    })
    .filter(([id]) => (ARM_ITEM_IDS as readonly string[]).includes(id)),
);

export const tmpDirs: string[] = [];

export function makeTmpDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

export function armGoldenPath(): string {
  const file = path.join(makeTmpDir('eval-python-arm-golden-'), 'arm.jsonl');
  fs.writeFileSync(file, ARM_ITEM_IDS.map((id) => `${goldenLines.get(id)!.raw}\n`).join(''));
  return file;
}

export function readTraces(tracesPath: string): Trace[] {
  return fs
    .readFileSync(tracesPath, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Trace);
}

export const RPC_PREFIX = '/rest/v1/rpc/';

export function itemRequest(prepared: InProcessEval, item: GoldenLine, options: unknown): NextRequest {
  return new NextRequest(`http://localhost${ROUTE_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rag-eval-secret': prepared.secret },
    body: JSON.stringify({
      schema_version: 1,
      query: item.question,
      conversation: item.conversation ?? [],
      rag_mode: 'strict',
      web_search: false,
      options,
      item_id: item.id,
    }),
  });
}

export function canonical(value: unknown): string {
  return JSON.stringify(value);
}

/**
 * The first difference between two call sequences: the call index and, for an rpc call, the argument key whose value or position
 * differs; null when both sequences send the same calls in the same order with deep-equal argument bodies in the same key order.
 */
export function firstCallDifference(expected: FakeEdgeCall[], actual: FakeEdgeCall[]): string | null {
  const length = Math.max(expected.length, actual.length);
  for (let index = 0; index < length; index += 1) {
    const a = expected[index];
    const b = actual[index];
    if (!a || !b) return `call ${index}: ${a ? a.path : 'none'} (TS) vs ${b ? b.path : 'none'} (Python)`;
    if (a.method !== b.method || a.path !== b.path) return `call ${index}: ${a.method} ${a.path} (TS) vs ${b.method} ${b.path} (Python)`;
    if (!a.path.startsWith(RPC_PREFIX)) continue;
    const aKeys = Object.keys(a.args ?? {});
    const bKeys = Object.keys(b.args ?? {});
    const keyLength = Math.max(aKeys.length, bKeys.length);
    for (let k = 0; k < keyLength; k += 1) {
      if (aKeys[k] !== bKeys[k]) return `call ${index} ${a.path}: argument key ${k} is ${aKeys[k] ?? 'none'} (TS) vs ${bKeys[k] ?? 'none'} (Python)`;
      const key = aKeys[k]!;
      if (canonical(a.args![key]) !== canonical(b.args![key])) return `call ${index} ${a.path}: argument ${key} differs`;
    }
  }
  return null;
}

export function without<T>(record: Record<string, T> | undefined, key: string): Record<string, T> {
  const { [key]: _dropped, ...rest } = record ?? {};
  return rest;
}
