import {
  TENANT_LINE_FINDING_CODES,
  checkTenantLinePattern,
  validateTenantLinePattern,
  type TenantLinePatternKind,
} from '../patterns/tenant-line-pattern';
import {
  MAX_PATTERNS_PER_LIST,
  MAX_PATTERN_NAME_CHARS,
  REFERENCE_DOC_GROUP,
  groupNamesOf,
  parseKeyTemplate,
  type ReferenceRuleSetInput,
} from './rules';

/**
 * Validation of a tenant reference rule set (CAP-06, D-26). The static check is synchronous and runs no match; the save-time check
 * adds the 04.2-14 probe in the worker through `checkTenantLinePattern`. Findings carry a path and a code, never pattern text.
 */

const OWN_CODES = [
  'invalid_shape',
  'template_too_long',
  'template_must_start_with_doc',
  'template_bad_placeholder',
  'template_duplicate_level',
  'template_level_count',
  'template_stray_brace',
  'invalid_attribute_name',
  'no_patterns',
  'too_many_patterns',
  'name_empty',
  'name_too_long',
  'duplicate_name',
  'duplicate_pattern',
  'invalid_flags',
  'unknown_group',
  'duplicate_group',
  'missing_level_group',
  'doc_group_not_allowed',
  'unit_group_count',
] as const;

export const REFERENCE_RULE_FINDING_CODES: readonly string[] = Object.freeze([
  ...OWN_CODES,
  ...TENANT_LINE_FINDING_CODES.filter((code) => !(OWN_CODES as readonly string[]).includes(code)),
]);

export interface ReferenceRuleFinding {
  path: string;
  code: string;
}

export type ReferenceRuleValidation = { ok: true; levels: string[] } | { ok: false; findings: ReferenceRuleFinding[] };

export type ReferencePatternListName = 'reference_patterns' | 'unit_patterns';

const ATTRIBUTE_NAME_RE = /^[a-z][a-z0-9_]{0,39}$/;
const TOP_KEYS = ['key_template', 'document_key_attribute', 'reference_patterns', 'unit_patterns'];
const ENTRY_KEYS = new Set(['name', 'pattern', 'flags']);

class Findings {
  private readonly byPath = new Map<string, Set<string>>();

  add(path: string, code: string): void {
    const codes = this.byPath.get(path) ?? new Set<string>();
    codes.add(code);
    this.byPath.set(path, codes);
  }

  get size(): number {
    return this.byPath.size;
  }

  list(): ReferenceRuleFinding[] {
    const out: ReferenceRuleFinding[] = [];
    for (const [path, codes] of this.byPath) {
      for (const code of REFERENCE_RULE_FINDING_CODES) if (codes.has(code)) out.push({ path, code });
    }
    return out;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function patternKindOf(list: ReferencePatternListName): TenantLinePatternKind {
  return list === 'unit_patterns' ? 'heading' : 'boilerplate_line';
}

/** Group rules of decision 3; codes only, for one pattern against the template's levels. */
export function groupFindingsOf(list: ReferencePatternListName, pattern: string, levels: readonly string[]): string[] {
  const codes = new Set<string>();
  const seen = new Set<string>();
  const levelsNamed = new Set<string>();
  for (const name of groupNamesOf(pattern)) {
    if (seen.has(name)) codes.add('duplicate_group');
    seen.add(name);
    if (name === REFERENCE_DOC_GROUP) {
      if (list === 'unit_patterns') codes.add('doc_group_not_allowed');
    } else if (levels.includes(name)) {
      levelsNamed.add(name);
    } else {
      codes.add('unknown_group');
    }
  }
  if (list === 'reference_patterns' && levelsNamed.size === 0) codes.add('missing_level_group');
  if (list === 'unit_patterns' && levelsNamed.size !== 1) codes.add('unit_group_count');
  return [...codes];
}

function checkList(list: ReferencePatternListName, value: unknown, levels: readonly string[] | null, findings: Findings): void {
  if (!Array.isArray(value)) {
    findings.add(list, 'invalid_shape');
    return;
  }
  if (value.length === 0) {
    findings.add(list, 'no_patterns');
    return;
  }
  if (value.length > MAX_PATTERNS_PER_LIST) {
    findings.add(list, 'too_many_patterns');
    return;
  }
  const names = new Set<string>();
  const patterns = new Set<string>();
  value.forEach((entry: unknown, index: number) => {
    const base = `${list}.${index}`;
    if (!isRecord(entry) || Object.keys(entry).some((key) => !ENTRY_KEYS.has(key))) {
      findings.add(base, 'invalid_shape');
      return;
    }
    const { name, pattern, flags } = entry;
    if (typeof name !== 'string') findings.add(`${base}.name`, 'invalid_shape');
    else if (name.trim().length === 0) findings.add(`${base}.name`, 'name_empty');
    else if (name.length > MAX_PATTERN_NAME_CHARS) findings.add(`${base}.name`, 'name_too_long');
    else if (names.has(name)) findings.add(`${base}.name`, 'duplicate_name');
    if (typeof name === 'string') names.add(name);

    const flagsOk = flags === undefined || flags === 'u' || flags === 'iu';
    if (!flagsOk) findings.add(`${base}.flags`, 'invalid_flags');

    if (typeof pattern !== 'string') {
      findings.add(`${base}.pattern`, 'invalid_shape');
      return;
    }
    if (patterns.has(pattern)) findings.add(`${base}.pattern`, 'duplicate_pattern');
    patterns.add(pattern);
    const validation = validateTenantLinePattern(patternKindOf(list), pattern, flagsOk ? (flags ?? 'u') : 'u');
    if (!validation.ok) for (const finding of validation.findings) findings.add(`${base}.pattern`, finding.code);
    if (levels) for (const code of groupFindingsOf(list, pattern, levels)) findings.add(`${base}.pattern`, code);
  });
}

/** Synchronous static check of a whole rule set: shape, template, attribute name, list limits, group rules, tenant-line rules. */
export function validateReferenceRuleSet(input: unknown): ReferenceRuleValidation {
  const findings = new Findings();
  if (!isRecord(input)) return { ok: false, findings: [{ path: '', code: 'invalid_shape' }] };
  for (const key of Object.keys(input)) if (!TOP_KEYS.includes(key)) findings.add(key, 'invalid_shape');

  let levels: string[] | null = null;
  if (typeof input.key_template !== 'string') findings.add('key_template', 'invalid_shape');
  else {
    const parsed = parseKeyTemplate(input.key_template);
    if (parsed.ok) levels = parsed.levels;
    else findings.add('key_template', parsed.code);
  }

  if (typeof input.document_key_attribute !== 'string') findings.add('document_key_attribute', 'invalid_shape');
  else if (!ATTRIBUTE_NAME_RE.test(input.document_key_attribute)) findings.add('document_key_attribute', 'invalid_attribute_name');

  checkList('reference_patterns', input.reference_patterns, levels, findings);
  checkList('unit_patterns', input.unit_patterns, levels, findings);

  if (findings.size > 0 || !levels) return { ok: false, findings: findings.list() };
  return { ok: true, levels };
}

/** Save-time check: the static check, then the time-boxed probe for every pattern (a sole no_alphanumeric is not a refusal). */
export async function checkReferenceRuleSet(input: unknown, options: { signal?: AbortSignal } = {}): Promise<ReferenceRuleValidation> {
  options.signal?.throwIfAborted();
  const statically = validateReferenceRuleSet(input);
  if (!statically.ok) return statically;
  const rules = input as ReferenceRuleSetInput;
  const findings = new Findings();
  for (const list of ['reference_patterns', 'unit_patterns'] as const) {
    for (const [index, entry] of rules[list].entries()) {
      const probed = await checkTenantLinePattern(patternKindOf(list), entry.pattern, entry.flags ?? 'u', { signal: options.signal });
      if (!probed.ok) {
        for (const finding of probed.findings) {
          findings.add(`${list}.${index}.${finding.code === 'invalid_flags' ? 'flags' : 'pattern'}`, finding.code);
        }
      }
    }
  }
  if (findings.size > 0) return { ok: false, findings: findings.list() };
  return statically;
}
