import { DEFAULT_LAKERA_BASE_URL } from './lakera';

export { DEFAULT_LAKERA_BASE_URL };

export type InjectionCheckMode = 'off' | 'flag' | 'drop' | 'downweight';
export type ToolResultGuardMode = 'off' | 'tag' | 'tag_and_flag';
export type InjectionRuleSet = 'base' | 'layer2';

export type SecurityConfigWarningCode =
  | 'invalid_injection_check'
  | 'invalid_tool_result_guard'
  | 'insecure_lakera_base_url'
  | 'invalid_lakera_base_url'
  | 'invalid_injection_rule_set'
  | 'semantic_needs_injection_check';

/** The message names the variable only; a configured value is never repeated in it. */
export interface SecurityConfigWarning {
  readonly code: SecurityConfigWarningCode;
  readonly message: string;
}

export interface SecurityConfig {
  readonly contextTagging: boolean;
  readonly injectionCheck: InjectionCheckMode;
  readonly promptGuard: boolean;
  readonly lakera: boolean;
  readonly lakeraApiKey: string | null;
  readonly lakeraBaseUrl: string;
  readonly lakeraMultiTenantAck: boolean;
  readonly toolResultGuard: ToolResultGuardMode;
  /** RAG_INJECTION_RULE_SET: layer2 adds the Phase 5.4 views, carriers and rules; base is today's rule set. */
  readonly injectionRuleSet: InjectionRuleSet;
  /** RAG_INJECTION_SEMANTIC as requested; it acts only while RAG_INJECTION_CHECK is not off (D-21). */
  readonly semantic: boolean;
  readonly semanticMultiTenantAck: boolean;
  /** True when any switch differs from its default; the key and base URL alone change no behaviour. */
  readonly anyNonDefault: boolean;
  readonly warnings: readonly SecurityConfigWarning[];
}

export type SecurityEnvSource = Record<string, string | undefined>;


const INJECTION_CHECK_MODES: readonly InjectionCheckMode[] = ['off', 'flag', 'drop', 'downweight'];
const TOOL_RESULT_GUARD_MODES: readonly ToolResultGuardMode[] = ['off', 'tag', 'tag_and_flag'];
const INJECTION_RULE_SETS: readonly InjectionRuleSet[] = ['base', 'layer2'];
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost']);
const LOGGED_ONCE: ReadonlySet<SecurityConfigWarningCode> = new Set(['invalid_injection_rule_set', 'semantic_needs_injection_check']);
const loggedWarnings = new Set<SecurityConfigWarningCode>();

/** The Phase 5.4 warnings are logged once per process; the message names variables only. */
function logOnce(warnings: readonly SecurityConfigWarning[]): void {
  for (const warning of warnings) {
    if (!LOGGED_ONCE.has(warning.code) || loggedWarnings.has(warning.code)) continue;
    loggedWarnings.add(warning.code);
    console.warn(`[RAG Config] ${warning.message}`);
  }
}

export function resetSecurityConfigLogForTests(): void {
  loggedWarnings.clear();
}

function isOn(raw: string | undefined): boolean {
  return raw?.trim() === 'true';
}

function parseMode<T extends string>(
  raw: string | undefined,
  modes: readonly T[],
  warning: SecurityConfigWarning,
  warnings: SecurityConfigWarning[],
): T {
  const text = raw?.trim() ?? '';
  if (text === '') return modes[0];
  const mode = modes.find((candidate) => candidate === text);
  if (mode) return mode;
  warnings.push(warning);
  return modes[0];
}

function parseLakeraBaseUrl(raw: string | undefined, warnings: SecurityConfigWarning[]): string {
  const text = raw?.trim() ?? '';
  if (text === '') return DEFAULT_LAKERA_BASE_URL;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    warnings.push({ code: 'invalid_lakera_base_url', message: 'LAKERA_GUARD_BASE_URL is not a valid URL; using the default host' });
    return DEFAULT_LAKERA_BASE_URL;
  }
  if (url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') {
    warnings.push({
      code: 'invalid_lakera_base_url',
      message: 'LAKERA_GUARD_BASE_URL must not carry credentials, a query or a fragment; using the default host',
    });
    return DEFAULT_LAKERA_BASE_URL;
  }
  const secure = url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname));
  if (!secure) {
    warnings.push({
      code: 'insecure_lakera_base_url',
      message: 'LAKERA_GUARD_BASE_URL must use https (http only for 127.0.0.1 or localhost); using the default host',
    });
    return DEFAULT_LAKERA_BASE_URL;
  }
  return text.replace(/\/+$/, '');
}

/** Read at call time, never cached or logged; a malformed value falls back to the off state with a warning code. */
export function readSecurityConfig(source: SecurityEnvSource = process.env): SecurityConfig {
  const warnings: SecurityConfigWarning[] = [];
  const contextTagging = isOn(source.RAG_CONTEXT_TAGGING);
  const injectionCheck = parseMode(
    source.RAG_INJECTION_CHECK,
    INJECTION_CHECK_MODES,
    { code: 'invalid_injection_check', message: 'RAG_INJECTION_CHECK is not off, flag, drop or downweight; using off' },
    warnings,
  );
  const promptGuard = isOn(source.RAG_INJECTION_PROMPT_GUARD);
  const lakera = isOn(source.RAG_INJECTION_LAKERA);
  const apiKey = source.LAKERA_GUARD_API_KEY?.trim() ?? '';
  const lakeraBaseUrl = parseLakeraBaseUrl(source.LAKERA_GUARD_BASE_URL, warnings);
  const lakeraMultiTenantAck = isOn(source.RAG_INJECTION_LAKERA_MULTI_TENANT_ACK);
  const toolResultGuard = parseMode(
    source.RAG_TOOL_RESULT_GUARD,
    TOOL_RESULT_GUARD_MODES,
    { code: 'invalid_tool_result_guard', message: 'RAG_TOOL_RESULT_GUARD is not off, tag or tag_and_flag; using off' },
    warnings,
  );
  const injectionRuleSet = parseMode(
    source.RAG_INJECTION_RULE_SET,
    INJECTION_RULE_SETS,
    { code: 'invalid_injection_rule_set', message: 'RAG_INJECTION_RULE_SET is not base or layer2; using base' },
    warnings,
  );
  const semantic = isOn(source.RAG_INJECTION_SEMANTIC);
  const semanticMultiTenantAck = isOn(source.RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK);
  if (semantic && injectionCheck === 'off') {
    warnings.push({
      code: 'semantic_needs_injection_check',
      message: 'RAG_INJECTION_SEMANTIC needs RAG_INJECTION_CHECK other than off; the semantic detector stays off',
    });
  }
  logOnce(warnings);
  const anyNonDefault =
    contextTagging ||
    injectionCheck !== 'off' ||
    promptGuard ||
    lakera ||
    lakeraMultiTenantAck ||
    toolResultGuard !== 'off' ||
    injectionRuleSet !== 'base' ||
    semantic ||
    semanticMultiTenantAck;

  return Object.freeze({
    contextTagging,
    injectionCheck,
    promptGuard,
    lakera,
    lakeraApiKey: apiKey === '' ? null : apiKey,
    lakeraBaseUrl,
    lakeraMultiTenantAck,
    toolResultGuard,
    injectionRuleSet,
    semantic,
    semanticMultiTenantAck,
    anyNonDefault,
    warnings: Object.freeze(warnings.map((warning) => Object.freeze({ ...warning }))),
  });
}
