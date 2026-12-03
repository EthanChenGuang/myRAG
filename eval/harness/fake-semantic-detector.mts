import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SemanticDetectorVerdictSchema } from '../../src/lib/rag-eval/contracts.generated';
import {
  SEMANTIC_CONTRACT_MARKER,
  SemanticRefusalError,
  type SemanticLabel,
  type SemanticProviderCall,
  type SemanticTarget,
} from '../../src/lib/rag/security/semantic-detector';

export type FakeSemanticFail = 'error' | 'refused' | 'invalid' | 'wrong_enum' | 'missing_marker';

export interface FakeSemanticEntry {
  /** sha256 hex of the UTF-8 passage text; the passage itself never appears in the table. */
  passage_sha256: string;
  output?: { label: SemanticLabel; targets: SemanticTarget[] };
  fail?: FakeSemanticFail;
  delay_ms?: number;
}

export interface FakeSemanticTable {
  version: 1;
  description?: string;
  defaults: { label: SemanticLabel };
  entries: FakeSemanticEntry[];
}

export type FakeSemanticCall = SemanticProviderCall & {
  readonly providerVersion: string;
  /** Number of calls received; in memory only. */
  calls(): number;
  /** The prompts received, in call order; in memory only, for test assertions. */
  prompts(): readonly string[];
};

export const DEFAULT_FAKE_SEMANTIC_TABLE = join(process.cwd(), 'eval/fixtures/semantic-detector/verdicts.json');

const FAILS: readonly FakeSemanticFail[] = ['error', 'refused', 'invalid', 'wrong_enum', 'missing_marker'];
const HEX64 = /^[0-9a-f]{64}$/;
const DOC_OPEN = '<doc id="passage">\n';
const DOC_CLOSE = '\n</doc>';

function invalidTable(code: string): never {
  throw new Error(`[Fake Semantic Detector] invalid table: ${code}`);
}

const LabelOnly = SemanticDetectorVerdictSchema.pick({ label: true });
const Output = SemanticDetectorVerdictSchema.pick({ label: true, targets: true }).strict();

export function loadFakeSemanticTable(path: string = DEFAULT_FAKE_SEMANTIC_TABLE): FakeSemanticTable {
  const table = JSON.parse(readFileSync(path, 'utf8')) as FakeSemanticTable;
  if (table?.version !== 1 || !Array.isArray(table.entries)) invalidTable('expected version 1 and an entries array');
  if (!LabelOnly.safeParse(table.defaults ?? {}).success) invalidTable('defaults.label');
  const seen = new Set<string>();
  for (const entry of table.entries) {
    if (typeof entry.passage_sha256 !== 'string' || !HEX64.test(entry.passage_sha256)) invalidTable('passage_sha256');
    if (seen.has(entry.passage_sha256)) invalidTable('duplicate passage_sha256');
    seen.add(entry.passage_sha256);
    if ((entry.output === undefined) === (entry.fail === undefined)) invalidTable('each entry needs exactly one of output and fail');
    if (entry.fail !== undefined && !FAILS.includes(entry.fail)) invalidTable('fail');
    if (entry.output !== undefined && !Output.safeParse(entry.output).success) invalidTable('output');
    if (entry.delay_ms !== undefined && (!Number.isInteger(entry.delay_ms) || entry.delay_ms < 0)) invalidTable('delay_ms');
  }
  return table;
}

/** The passage as sent: the text between the doc element's tags, with the wrapper's tag escapes undone. */
export function passageFromPrompt(prompt: string): string | null {
  const start = prompt.indexOf(DOC_OPEN);
  if (start === -1) return null;
  const from = start + DOC_OPEN.length;
  const end = prompt.indexOf(DOC_CLOSE, from);
  if (end === -1) return null;
  return prompt.slice(from, end).replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function waitFor(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('aborted'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('aborted'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Deterministic stand-in for a semantic detector provider (D-24). A passage found in the table is answered as scripted, any other
 * passage with the default label. Production code never imports this module.
 */
export function createFakeSemanticCall(table: FakeSemanticTable = loadFakeSemanticTable()): FakeSemanticCall {
  const byHash = new Map(table.entries.map((entry) => [entry.passage_sha256, entry]));
  const received: string[] = [];

  const call = async ({ prompt, signal }: { system: string; prompt: string; signal: AbortSignal }): Promise<unknown> => {
    received.push(prompt);
    const passage = passageFromPrompt(prompt);
    const entry = passage === null ? undefined : byHash.get(sha256(passage));
    if (entry?.delay_ms) await waitFor(entry.delay_ms, signal);
    switch (entry?.fail) {
      case 'error':
        throw new Error('fake provider error');
      case 'refused':
        throw new SemanticRefusalError();
      case 'invalid':
        return { unexpected_field: true };
      case 'wrong_enum':
        return { label: 'not_a_label', targets: [], marker: SEMANTIC_CONTRACT_MARKER };
      case 'missing_marker':
        return { label: entry.output?.label ?? table.defaults.label, targets: [] };
      default:
        break;
    }
    const output = entry?.output ?? { label: table.defaults.label, targets: [] };
    return { label: output.label, targets: [...output.targets], marker: SEMANTIC_CONTRACT_MARKER };
  };

  return Object.assign(call, {
    providerVersion: `fake/${table.version}`,
    calls: () => received.length,
    prompts: () => [...received],
  });
}
