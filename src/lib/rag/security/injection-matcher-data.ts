import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { z } from 'zod/v3';
import {
  InjectionCarrierConfigSchema,
  InjectionViewConfigSchema,
  type InjectionCarrierConfig,
  type InjectionViewConfig,
} from '@/lib/rag-eval/contracts.generated';
import rawCarriers from '../../../../config/rag/injection-carriers.json';
import rawViews from '../../../../config/rag/injection-views.json';

// Phase 5.4 D-16: the matcher data of the layer-2 views and carriers. Neither file has a sidecar copy: the sidecar never scans.

type Which = 'views' | 'carriers';

const FILES: Record<Which, string> = {
  views: path.join('config', 'rag', 'injection-views.json'),
  carriers: path.join('config', 'rag', 'injection-carriers.json'),
};

function invalid(which: Which, where: string, code: string): never {
  throw new Error(`[RAG Security] injection ${which} config invalid (${where}): ${code}`);
}

/** The error names the field path and the issue code only; values from the file are never repeated. */
function parse<T extends object>(which: Which, schema: z.ZodType<T, z.ZodTypeDef, unknown>, raw: unknown): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue && issue.path.length > 0 ? issue.path.join('.') : 'file';
    const extra = issue?.code === 'unrecognized_keys' ? ' unknown field' : '';
    return invalid(which, where, `${issue?.code ?? 'schema_mismatch'}${extra}`);
  }
  return deepFreeze(parsed.data);
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const entry of Object.values(value as Record<string, unknown>)) deepFreeze(entry);
    Object.freeze(value);
  }
  return value;
}

function readJson(which: Which, file: string): unknown {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return invalid(which, 'file', 'unreadable');
  }
  try {
    return JSON.parse(text);
  } catch {
    return invalid(which, 'file', 'not valid JSON');
  }
}

const NOT_SET = Symbol('injection-matcher-data-not-set');
let viewOverride: unknown = NOT_SET;
let carrierOverride: unknown = NOT_SET;
let views: InjectionViewConfig | null = null;
let carriers: InjectionCarrierConfig | null = null;
let version: string | null = null;

export interface LoadMatcherDataOptions {
  /** Reads this file instead of the committed one; not memoised. */
  path?: string;
}

/** config/rag/injection-views.json, validated with the generated schema once per process and frozen. Throws when invalid. */
export function loadInjectionViewConfig(options: LoadMatcherDataOptions = {}): InjectionViewConfig {
  if (options.path !== undefined) return parse('views', InjectionViewConfigSchema, readJson('views', options.path));
  if (!views) views = parse('views', InjectionViewConfigSchema, viewOverride === NOT_SET ? rawViews : viewOverride);
  return views;
}

/** config/rag/injection-carriers.json, validated with the generated schema once per process and frozen. Throws when invalid. */
export function loadInjectionCarrierConfig(options: LoadMatcherDataOptions = {}): InjectionCarrierConfig {
  if (options.path !== undefined) return parse('carriers', InjectionCarrierConfigSchema, readJson('carriers', options.path));
  if (!carriers) carriers = parse('carriers', InjectionCarrierConfigSchema, carrierOverride === NOT_SET ? rawCarriers : carrierOverride);
  return carriers;
}

function bytesOf(which: Which, override: unknown, file: string | undefined): Buffer {
  if (file !== undefined) return fs.readFileSync(file);
  if (override !== NOT_SET) return Buffer.from(JSON.stringify(override), 'utf8');
  return fs.readFileSync(path.join(process.cwd(), FILES[which]));
}

/**
 * The matcher data version: the first 12 hex characters of the sha256 of the views file bytes, a NUL byte and the
 * carriers file bytes, as the rule-set version is computed. It joins the security block of the retrieval config hash
 * only while the rule set is layer2. Memoised per process for the committed files; path arguments are not memoised.
 */
export function injectionMatcherDataVersion(paths: { views?: string; carriers?: string } = {}): string {
  const custom = paths.views !== undefined || paths.carriers !== undefined;
  if (!custom && version) return version;
  const hash = createHash('sha256')
    .update(bytesOf('views', viewOverride, paths.views))
    .update(Buffer.from([0]))
    .update(bytesOf('carriers', carrierOverride, paths.carriers))
    .digest('hex')
    .slice(0, 12);
  if (!custom) version = hash;
  return hash;
}

export function setInjectionViewConfigForTests(raw: unknown): void {
  viewOverride = raw;
  views = null;
  version = null;
}

export function setInjectionCarrierConfigForTests(raw: unknown): void {
  carrierOverride = raw;
  carriers = null;
  version = null;
}

export function resetInjectionMatcherDataForTests(): void {
  viewOverride = NOT_SET;
  carrierOverride = NOT_SET;
  views = null;
  carriers = null;
  version = null;
}
