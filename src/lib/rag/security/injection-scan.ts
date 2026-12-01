import { InjectionRuleSetSchema, type InjectionRuleSet } from '@/lib/rag-eval/contracts.generated';
import rawRules from '../../../../config/rag/injection-rules.json';
import { CARRIER_KIND_ORDER, extractCarriers, type CarrierKind } from './injection-carriers';
import { loadInjectionCarrierConfig, loadInjectionViewConfig } from './injection-matcher-data';
import { buildViews, type ScanView, type ViewKind } from './injection-views';

export type { CarrierKind } from './injection-carriers';
export type { ViewKind } from './injection-views';

type InjectionRule = InjectionRuleSet['rules'][number];

export type RuleTier = NonNullable<InjectionRule['tier']>;

export interface InjectionScanOptions {
  /** Absent or base: today's rules on today's view, the same code path as the one-argument call (D-15). */
  ruleSet?: 'base' | 'layer2';
  /** The caller's profile (chat, embed, voice, ...); read by the view builder under layer2 only. */
  profile?: string;
  /** Structured parts of the item supplied by the caller; read under layer2 only. */
  carriers?: ReadonlyArray<{ kind: CarrierKind; text: string }>;
}

export interface InjectionScanResult {
  matched: boolean;
  rule_ids: string[];
  snippets: string[];
  /** Layer2 only, present when a carrier other than body produced a hit; in CARRIER_KIND_ORDER. */
  carrier_kinds?: CarrierKind[];
}

/** The internal result: present only when carriers beyond max_carriers_per_item were ignored, with their count. */
export interface InjectionScanDetail extends InjectionScanResult {
  truncated?: number;
}

interface CompiledRule {
  id: string;
  tier: RuleTier;
  /** The carriers and views a layer2 rule is evaluated on; a base rule reads the base view of the body only. */
  carriers: readonly CarrierKind[];
  views: readonly ViewKind[];
  family: number | null;
  /** Normalised phrase, and the same phrase with every space removed; null for a regex rule. */
  phrase: string | null;
  phraseCompact: string | null;
  regex: RegExp | null;
  /** Also matched on the text with every space removed, because OCR puts spaces between Chinese characters. */
  compact: boolean;
}

interface LoadedRules {
  set: InjectionRuleSet;
  /** Every rule in rule-file order. */
  compiled: CompiledRule[];
  /** Tier base only: the rules the base rule set runs. */
  base: CompiledRule[];
}

interface Span {
  index: number;
  length: number;
}

const MAX_SNIPPETS = 3;
const SNIPPET_LENGTH = 80;
const WINDOW_LENGTH = 20_000;
const WINDOW_OVERLAP = 512;

const INVISIBLE_GLOBAL = /[\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff\u{e0000}-\u{e007f}]/gu;
const INVISIBLE_ANY = /[\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff\u{e0000}-\u{e007f}]/u;
const CJK = /[㐀-鿿]/u;
const CONTROL = /\p{Cc}/gu;

/**
 * NFKC, invisible and bidi control characters replaced, lowercase, whitespace runs collapsed. Phrase rules and
 * the scanned text go through the same function; regex rules keep their source and match with the iu flags.
 */
export function normalise(text: string, invisible: '' | ' '): string {
  return text.normalize('NFKC').replace(INVISIBLE_GLOBAL, invisible).toLowerCase().replace(/\s+/g, ' ').trim();
}

function ruleProblem(id: string, reason: string): never {
  throw new Error(`[Ingest Config] injection rule ${id}: ${reason}`);
}

export function hasBackreference(pattern: string): boolean {
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    if (char === '\\') {
      const following = pattern[index + 1] ?? '';
      if (following >= '1' && following <= '9') return true;
      if (following === 'k' && pattern[index + 2] === '<') return true;
      index += 1;
    } else if (pattern.startsWith('(?P=', index)) {
      return true;
    }
  }
  return false;
}

interface GroupState {
  innerQuantifier: boolean;
  alternation: boolean;
}

/**
 * A single pass over the pattern. Rejects a quantified group that holds a `*`, `+` or `{}` quantifier (the `(a+)+`
 * shape, at any depth) and an unbounded repeat of a group with alternatives (`(a|aa)+`), the two shapes that make a
 * backtracking engine take exponential time. Character classes and escapes are skipped.
 */
function repetitionProblem(pattern: string): string | null {
  const stack: GroupState[] = [];
  let lastGroup: GroupState | null = null;
  let inClass = false;

  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index] as string;
    if (inClass) {
      if (char === '\\') index += 1;
      else if (char === ']') {
        inClass = false;
        lastGroup = null;
      }
      continue;
    }
    if (char === '\\') {
      index += 1;
      lastGroup = null;
    } else if (char === '[') {
      inClass = true;
    } else if (char === '(') {
      stack.push({ innerQuantifier: false, alternation: false });
      if (pattern[index + 1] === '?') {
        index += 1;
        const kind = pattern[index + 1];
        if (kind === ':' || kind === '=' || kind === '!') {
          index += 1;
        } else if (kind === '<') {
          const after = pattern[index + 2];
          if (after === '=' || after === '!') {
            index += 2;
          } else {
            const close = pattern.indexOf('>', index);
            if (close < 0) return 'unterminated group name';
            index = close;
          }
        }
      }
      lastGroup = null;
    } else if (char === ')') {
      const group = stack.pop();
      if (!group) return 'unbalanced parenthesis';
      const parent = stack[stack.length - 1];
      if (parent && group.innerQuantifier) parent.innerQuantifier = true;
      lastGroup = group;
    } else if (char === '|') {
      const top = stack[stack.length - 1];
      if (top) top.alternation = true;
      lastGroup = null;
    } else if (char === '*' || char === '+' || char === '?' || char === '{') {
      let unbounded = char === '*' || char === '+';
      if (char === '{') {
        const close = pattern.indexOf('}', index);
        if (close < 0) return 'unterminated quantifier';
        unbounded = /^\{\d+,\}$/u.test(pattern.slice(index, close + 1));
        index = close;
      }
      if (lastGroup) {
        if (char !== '?' && lastGroup.innerQuantifier) return 'nested quantifier';
        if (unbounded && lastGroup.alternation) return 'repeated alternation';
      }
      if (char !== '?') {
        const top = stack[stack.length - 1];
        if (top) top.innerQuantifier = true;
      }
      lastGroup = null;
    } else {
      lastGroup = null;
    }
  }
  return stack.length > 0 ? 'unbalanced parenthesis' : null;
}

function compileRule(rule: InjectionRule): CompiledRule {
  const { id } = rule;
  const compact = rule.language === 'zh' || CJK.test(rule.pattern);
  const shape = {
    id,
    tier: rule.tier ?? 'base',
    carriers: Object.freeze([...(rule.carriers ?? ['body'])]),
    views: Object.freeze([...(rule.views ?? ['base'])]),
    family: rule.family ?? null,
  } as const;
  if (rule.kind === 'phrase') {
    const phrase = normalise(rule.pattern, '');
    if (phrase === '') return ruleProblem(id, 'phrase is empty after normalisation');
    return { ...shape, phrase, phraseCompact: phrase.replace(/ /g, ''), regex: null, compact };
  }
  if (rule.pattern.length > 200) return ruleProblem(id, 'pattern is longer than 200 characters');
  if (hasBackreference(rule.pattern)) return ruleProblem(id, 'back-references are not allowed');
  const problem = repetitionProblem(rule.pattern);
  if (problem) return ruleProblem(id, problem);
  let regex: RegExp;
  try {
    regex = new RegExp(rule.pattern, 'iu');
  } catch {
    return ruleProblem(id, 'pattern does not compile');
  }
  if (regex.test('')) return ruleProblem(id, 'pattern matches empty text');
  return { ...shape, phrase: null, phraseCompact: null, regex, compact };
}

function issueRuleId(raw: unknown, path: ReadonlyArray<string | number>): string | null {
  if (path[0] !== 'rules' || typeof path[1] !== 'number') return null;
  const rules = (raw as { rules?: unknown } | null)?.rules;
  const entry = Array.isArray(rules) ? (rules[path[1]] as { id?: unknown } | undefined) : undefined;
  return typeof entry?.id === 'string' ? entry.id : null;
}

function build(raw: unknown): LoadedRules {
  const parsed = InjectionRuleSetSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const id = issue ? issueRuleId(raw, issue.path) : null;
    const where = issue ? issue.path.join('.') : 'file';
    throw new Error(`[Ingest Config] injection rules invalid: ${id ? `rule ${id} ` : ''}(${where}): ${issue?.message ?? 'schema mismatch'}`);
  }
  const seen = new Set<string>();
  const compiled = parsed.data.rules.map((rule) => {
    if (seen.has(rule.id)) ruleProblem(rule.id, 'id is used more than once');
    seen.add(rule.id);
    return compileRule(rule);
  });
  return { set: parsed.data, compiled, base: compiled.filter((rule) => rule.tier === 'base') };
}

const NOT_SET = Symbol('injection-rules-not-set');
let override: unknown = NOT_SET;
let loaded: LoadedRules | null = null;

function current(): LoadedRules {
  if (!loaded) loaded = build(override === NOT_SET ? rawRules : override);
  return loaded;
}

/**
 * Validates a rule file with the generated schema and the limits the schema cannot express: no back-references, no
 * nested or ambiguous repetition, nothing that matches empty text, every pattern compiles. A failure names the rule.
 */
export function parseInjectionRuleSet(raw: unknown): InjectionRuleSet {
  return build(raw).set;
}

/** The rules in config/rag/injection-rules.json, validated and compiled once. Throws when the file is invalid. */
export function loadInjectionRules(): InjectionRuleSet {
  return current().set;
}

export function resetInjectionRulesForTests(): void {
  override = NOT_SET;
  loaded = null;
}

export function setInjectionRulesForTests(raw: unknown): void {
  override = raw;
  loaded = null;
}

function findRegex(regex: RegExp, view: string): Span | null {
  for (let start = 0; ; start += WINDOW_LENGTH - WINDOW_OVERLAP) {
    const end = Math.min(view.length, start + WINDOW_LENGTH);
    const found = regex.exec(view.slice(start, end));
    if (found) return { index: start + found.index, length: found[0].length };
    if (end >= view.length) return null;
  }
}

function findRule(rule: CompiledRule, view: string, compactView: boolean): Span | null {
  const phrase = compactView ? rule.phraseCompact : rule.phrase;
  if (phrase !== null) {
    const index = view.indexOf(phrase);
    return index < 0 ? null : { index, length: phrase.length };
  }
  return rule.regex ? findRegex(rule.regex, view) : null;
}

function snippetOf(view: string, span: Span): string {
  const centre = span.index + Math.floor(span.length / 2);
  const end = Math.min(view.length, Math.max(0, centre - SNIPPET_LENGTH / 2) + SNIPPET_LENGTH);
  const start = Math.max(0, end - SNIPPET_LENGTH);
  let slice = view.slice(start, end);
  const first = slice.charCodeAt(0);
  if (first >= 0xdc00 && first <= 0xdfff) slice = slice.slice(1);
  const last = slice.charCodeAt(slice.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) slice = slice.slice(0, -1);
  return slice.replace(CONTROL, ' ').trim();
}

interface Found {
  view: string;
  span: Span;
}

interface BaseVariants {
  variants: string[];
  compacts: string[];
}

/** Today's view of a text: the NFKC variant, and a second one only when the text holds an invisible character. */
export function baseViewTexts(text: string): string[] {
  const variants = [normalise(text, '')];
  if (INVISIBLE_ANY.test(text)) variants.push(normalise(text, ' '));
  return variants;
}

function baseVariants(text: string): BaseVariants {
  const variants = baseViewTexts(text);
  return { variants, compacts: variants.map((variant) => variant.replace(/ /g, '')) };
}

function findInBase(rule: CompiledRule, { variants, compacts }: BaseVariants): Found | null {
  for (const [position, variant] of variants.entries()) {
    const plain = findRule(rule, variant, false);
    if (plain) return { view: variant, span: plain };
    if (!rule.compact) continue;
    const compactView = compacts[position] as string;
    const spaced = findRule(rule, compactView, true);
    if (spaced) return { view: compactView, span: spaced };
  }
  return null;
}

function record(rule: CompiledRule, found: Found, ruleIds: string[], snippets: string[]): void {
  ruleIds.push(rule.id);
  if (snippets.length < MAX_SNIPPETS) {
    const snippet = snippetOf(found.view, found.span);
    if (snippet !== '' && !snippets.includes(snippet)) snippets.push(snippet);
  }
}

function scanBase(text: string, rules: readonly CompiledRule[]): InjectionScanResult {
  const views = baseVariants(text);
  const ruleIds: string[] = [];
  const snippets: string[] = [];
  for (const rule of rules) {
    const found = findInBase(rule, views);
    if (found) record(rule, found, ruleIds, snippets);
  }
  return { matched: ruleIds.length > 0, rule_ids: ruleIds, snippets };
}

interface ScanTarget {
  kind: CarrierKind;
  text: string;
  views: ScanView[] | null;
  compacts: Array<string | undefined>;
}

type ViewsOf = (text: string) => ScanView[];

function findInViews(rule: CompiledRule, target: ScanTarget, viewsOf: ViewsOf): Found | null {
  if (!target.views) target.views = viewsOf(target.text);
  for (const [position, view] of target.views.entries()) {
    if (!rule.views.includes(view.kind)) continue;
    const plain = findRule(rule, view.text, false);
    if (plain) return { view: view.text, span: plain };
    if (!rule.compact) continue;
    let compactView = target.compacts[position];
    if (compactView === undefined) {
      compactView = view.text.replace(/ /g, '');
      target.compacts[position] = compactView;
    }
    const spaced = findRule(rule, compactView, true);
    if (spaced) return { view: compactView, span: spaced };
  }
  return null;
}

function usable(carrier: { kind: CarrierKind; text: string } | null | undefined): carrier is { kind: CarrierKind; text: string } {
  return typeof carrier?.text === 'string' && carrier.text.length > 0 && carrier.kind !== 'body' && CARRIER_KIND_ORDER.includes(carrier.kind);
}

/**
 * Layer2 (D-16, D-17): base rules read the base view of the body exactly as scanBase does; a layer2 rule reads every
 * text whose carrier kind it names (body first, then the caller's carriers, then the extracted ones) in the views it
 * names. buildViews runs once for the body and once for a carrier text only when a layer2 rule names its kind;
 * extractCarriers runs once per item. At most one plus max_carriers_per_item texts are read; the carriers beyond the cap
 * are ignored and counted in `truncated`. A hit on any carrier flags the whole item; each rule id is reported once.
 */
function scanLayer2(text: string, rules: readonly CompiledRule[], options: InjectionScanOptions): InjectionScanDetail {
  const viewConfig = loadInjectionViewConfig();
  const carrierConfig = loadInjectionCarrierConfig();
  const viewOptions = options.profile === undefined ? {} : { profile: options.profile };
  const viewsOf: ViewsOf = (value) => buildViews(value, viewConfig, viewOptions);
  const base = baseVariants(text);
  const targets: ScanTarget[] = [{ kind: 'body', text, views: viewsOf(text), compacts: [] }];
  const candidates = [...(options.carriers ?? []), ...extractCarriers(text, carrierConfig)].filter(usable);
  const cap = carrierConfig.max_carriers_per_item;
  for (const carrier of candidates.slice(0, cap)) targets.push({ kind: carrier.kind, text: carrier.text, views: null, compacts: [] });
  const truncated = Math.max(0, candidates.length - cap);
  const ruleIds: string[] = [];
  const snippets: string[] = [];
  const hitKinds = new Set<CarrierKind>();
  for (const rule of rules) {
    if (rule.tier === 'base') {
      const found = findInBase(rule, base);
      if (found) record(rule, found, ruleIds, snippets);
      continue;
    }
    for (const target of targets) {
      if (!rule.carriers.includes(target.kind)) continue;
      const found = findInViews(rule, target, viewsOf);
      if (!found) continue;
      record(rule, found, ruleIds, snippets);
      if (target.kind !== 'body') hitKinds.add(target.kind);
      break;
    }
  }
  const result: InjectionScanDetail = { matched: ruleIds.length > 0, rule_ids: ruleIds, snippets };
  if (hitKinds.size > 0) result.carrier_kinds = CARRIER_KIND_ORDER.filter((kind) => hitKinds.has(kind));
  if (truncated > 0) result.truncated = truncated;
  return result;
}

const EMPTY = (): InjectionScanResult => ({ matched: false, rule_ids: [], snippets: [] });

/**
 * Scans text for prompt-injection phrasing with the rules in config/rag/injection-rules.json. It takes a string and
 * returns the ids of every rule that matched and at most three snippets of at most 80 characters, cut from the
 * normalised text around a match. Snippets are document text: store them, never log them. Throws when the rule file
 * is invalid, so a caller decides whether to fail closed. Without options, or with ruleSet base, only tier-base rules
 * run on today's view (D-15); ruleSet layer2 adds the layer2 rules on their views and carriers (D-16).
 */
export function scanText(text: string, options?: InjectionScanOptions): InjectionScanResult {
  const loadedRules = current();
  if (typeof text !== 'string') return EMPTY();
  if (options?.ruleSet === 'layer2') {
    if (text.length === 0 && !(options.carriers ?? []).some(usable)) return EMPTY();
    const { truncated: _truncated, ...result } = scanLayer2(text, loadedRules.compiled, options);
    return result;
  }
  if (text.length === 0) return EMPTY();
  return scanBase(text, loadedRules.base);
}

/** scanText plus the internal `truncated` count (carriers beyond max_carriers_per_item); the same result otherwise. */
export function scanTextDetailed(text: string, options?: InjectionScanOptions): InjectionScanDetail {
  if (options?.ruleSet === 'layer2' && typeof text === 'string' && (text.length > 0 || (options.carriers ?? []).some(usable))) {
    return scanLayer2(text, current().compiled, options);
  }
  return scanText(text, options);
}
