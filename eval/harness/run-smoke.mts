import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { resolveEvalNow } from './eval-clock.mts';
import { goldenInForceSha256, ingestModeGoldenPaths, mergeGoldenFiles, parseIngestRoutingFlags } from './ingest-mode.mts';
import { dropTableSplitItems } from './table-split.mts';
import { dropTemplatedItems } from './templated-fixtures.mts';
import { MEASUREMENT_PATH, resolveGatesMode } from './gate-mode.mts';
import { inProcessEnvPreview, liveQueryLlmConfigRefusal, runEval, type EvalRequestOptions } from './run-eval.mts';
import { LIVE_QUERY_LLM_USAGE_FILE, liveQueryLlmCiActive, liveQueryLlmProxyNotice } from './live-query-llm.mts';
import { ingestModeRetrievalEnv } from './ingest-mode.mts';
import { CHUNKING_PROFILES_NEED_INGEST, loadRunConfig, RunConfigError } from './run-config.mts';
import { loadEnvOverlay, OverlayError, writeOverlayReport, type EnvOverlay } from './env-overlay.mts';
import { phase52TierExitCode, runPhase52Tier } from './phase52-tier.mts';
import type { DeploymentMode, FixtureMode } from './pglite-supabase.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_BASELINES: Record<FixtureMode, string> = {
  prechunked: path.join(REPO_ROOT, 'eval/baselines/fixture-baseline.json'),
  ingest: path.join(REPO_ROOT, 'eval/baselines/fixture-ingest-baseline.json'),
};
/** Phase 6.2 D-16: the voice entry baseline, recorded from eval/config/runs/q62-voice-no-translate.json (prechunked). */
const DEFAULT_VOICE_BASELINE = path.join(REPO_ROOT, 'eval/baselines/fixture-voice-baseline.json');
const DEFAULT_GOLDEN = 'eval/fixtures/golden.jsonl';
// D-46: the golden-set manifest of each fixture mode's default golden files; a --golden override has none unless given.
const DEFAULT_GOLDEN_MANIFESTS: Record<FixtureMode, string> = {
  prechunked: 'eval/fixtures/golden.manifest.json',
  ingest: 'eval/fixtures/ingest/golden-ingest.manifest.json',
};
const NOISE_PATH = path.join(REPO_ROOT, 'eval/config/noise.json');
const DEFAULT_GATES_PATH = 'eval/config/quality-gates.json';
const SEC_LOG_SWITCHES = ['RAG_CONTEXT_TAGGING', 'RAG_INJECTION_CHECK', 'RAG_INJECTION_PROMPT_GUARD', 'RAG_INJECTION_LAKERA', 'RAG_TOOL_RESULT_GUARD'] as const;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function runPython(module: string, args: string[]): number {
  const result = spawnSync('uv', ['run', '--directory', path.join(REPO_ROOT, 'eval'), 'python', '-m', module, ...args], {
    stdio: 'inherit',
    cwd: REPO_ROOT,
  });
  if (result.error) throw result.error;
  return result.status ?? 3;
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      golden: { type: 'string' },
      corpus: { type: 'string', default: 'eval/fixtures/corpus' },
      'fixture-mode': { type: 'string', default: 'prechunked' },
      out: { type: 'string', default: 'eval/out/smoke' },
      'deployment-mode': { type: 'string', default: 'single-tenant' },
      'max-results': { type: 'string' },
      degrade: { type: 'string' },
      'base-url': { type: 'string' },
      'no-gate': { type: 'boolean', default: false },
      'embedding-profile': { type: 'string' },
      baseline: { type: 'string' },
      'include-drafts': { type: 'boolean', default: false },
      'run-config': { type: 'string' },
      org: { type: 'string' },
      user: { type: 'string' },
      routing: { type: 'string' },
      'force-tier': { type: 'string' },
      citations: { type: 'boolean', default: false },
      groundedness: { type: 'boolean', default: false },
      'table-split-doc-type': { type: 'string' },
      'table-header-repeat': { type: 'string' },
      'cache-pairs': { type: 'boolean', default: false },
      'allow-live-cache': { type: 'boolean', default: false },
      gates: { type: 'string' },
      'gates-mode': { type: 'string' },
      'gates-report-only': { type: 'string' },
      'golden-manifest': { type: 'string' },
      answers: { type: 'boolean', default: false },
      'no-answers': { type: 'boolean', default: false },
      'no-fixture-floor': { type: 'boolean', default: false },
      'eval-now': { type: 'string' },
      'env-overlay': { type: 'string' },
      phase52: { type: 'boolean', default: false },
      'rag-mode': { type: 'string' },
      'live-query-llm': { type: 'boolean', default: false },
      'live-query-llm-cap': { type: 'string' },
      'python-retrieval': { type: 'boolean', default: false },
      'python-retrieval-fail': { type: 'boolean', default: false },
      'python-transforms': { type: 'boolean', default: false },
    },
    strict: true,
  });

  // A-14: --live-query-llm answers the query-LLM calls of an in-process run through the app's createQueryLlm (paid calls), behind a
  // required call cap. Every refusal comes before any file is read or written.
  const liveQueryLlm = values['live-query-llm'] === true;
  const liveCapFlag = values['live-query-llm-cap'];
  let liveQueryLlmCap: number | undefined;
  if (liveCapFlag !== undefined && !liveQueryLlm) {
    console.error('[Eval Harness] --live-query-llm-cap needs --live-query-llm');
    return 2;
  }
  if (liveQueryLlm) {
    const conflicts: Array<[boolean, string]> = [
      [values['base-url'] !== undefined, '--base-url (a live app has its own query LLM)'],
      [values.baseline !== undefined, '--baseline (a live query-LLM run is never gated)'],
      [values['cache-pairs'] === true, '--cache-pairs'],
      [values.phase52 === true, '--phase52'],
    ];
    const conflict = conflicts.find(([present]) => present);
    if (conflict) {
      console.error(`[Eval Harness] --live-query-llm cannot be combined with ${conflict[1]}`);
      return 2;
    }
    if (liveQueryLlmCiActive(process.env)) {
      console.error('[Eval Harness] --live-query-llm is refused while CI is set: no workflow starts a paid query-LLM run');
      return 2;
    }
    const capText = (liveCapFlag ?? '').trim();
    liveQueryLlmCap = /^[0-9]+$/.test(capText) ? Number(capText) : Number.NaN;
    if (liveCapFlag === undefined || !Number.isInteger(liveQueryLlmCap) || liveQueryLlmCap < 1 || liveQueryLlmCap > 5000) {
      console.error('[Eval Harness] --live-query-llm needs --live-query-llm-cap <n>, an integer from 1 to 5000');
      return 2;
    }
    console.log(`[Eval Harness] live query-LLM run, cap ${liveQueryLlmCap} calls: not gated and never a baseline`);
    const notice = liveQueryLlmProxyNotice(process.env);
    if (notice) console.log(notice);
  }

  // 05.2-32 (D-42, D-54, D-62 a, b): --phase52 runs p52-all-off, p52-rules-on, p52-violating-partial, p52-violating-versions,
  // p52-violating-offtopic and p52-sec-output-guard, one child run each, and fails when any of their gates fails.
  if (values.phase52) {
    const conflicting = ['run-config', 'base-url', 'golden', 'env-overlay', 'baseline', 'no-gate', 'python-retrieval', 'python-retrieval-fail', 'python-transforms'].filter(
      (name) => values[name as keyof typeof values] !== undefined && values[name as keyof typeof values] !== false,
    );
    if (conflicting.length > 0 || values['fixture-mode'] !== 'prechunked') {
      console.error(`[Eval Harness] --phase52 runs its own configurations on the prechunked fixtures; omit ${conflicting.join(', ') || '--fixture-mode'}`);
      return 2;
    }
    const results = runPhase52Tier({ repoRoot: REPO_ROOT, outDir: path.resolve(values.out as string), deploymentMode: values['deployment-mode'] });
    for (const result of results) {
      console.log(`[Eval Harness] Phase 5.2 ${result.name}: ${result.code === 0 ? 'PASS' : `FAIL (exit ${result.code}${result.reason ? `, ${result.reason}` : ''})`}`);
    }
    return phase52TierExitCode(results);
  }

  // D-06, O-1: a gated run always adds the absolute gates (default eval/config/quality-gates.json, --gates names another file) to the
  // noise-band gate; only --no-gate leaves them out. --gates-mode report prints them without changing the exit code.
  const gatesFlag = values.gates?.trim();
  if (gatesFlag !== undefined && gatesFlag === '') {
    console.error('[Eval Harness] --gates must not be empty');
    return 2;
  }
  const gatesFile = gatesFlag !== undefined ? path.resolve(gatesFlag) : path.join(REPO_ROOT, DEFAULT_GATES_PATH);
  const gatesMode = values['gates-mode'];
  if (gatesMode !== undefined && gatesMode !== 'enforce' && gatesMode !== 'report') {
    console.error('[Eval Harness] --gates-mode must be enforce or report');
    return 2;
  }
  // Gap 3 (quick-53): ceilings that stay report-only while every other absolute check gates; rag_eval.gate validates the names.
  const gatesReportOnlyFlag = values['gates-report-only'];
  const gatesReportOnly = gatesReportOnlyFlag !== undefined ? gatesReportOnlyFlag.split(',').map((name) => name.trim()) : undefined;
  const goldenManifestFlag = values['golden-manifest']?.trim();
  if (goldenManifestFlag !== undefined && goldenManifestFlag === '') {
    console.error('[Eval Harness] --golden-manifest must not be empty');
    return 2;
  }

  // D-34: the output-cap sweep runs each mode; every other run keeps the default strict.
  const ragMode = values['rag-mode'];
  if (ragMode !== undefined && ragMode !== 'strict' && ragMode !== 'balanced') {
    console.error('[Eval Harness] --rag-mode must be strict or balanced');
    return 2;
  }

  // D-13: --answers answers every item with the instruction-sensitive fake generator; --env-overlay runs proposed settings.
  const envOverlayFlag = values['env-overlay']?.trim();
  if (envOverlayFlag !== undefined && envOverlayFlag === '') {
    console.error('[Eval Harness] --env-overlay must not be empty');
    return 2;
  }
  if (envOverlayFlag !== undefined && values['base-url']) {
    console.error('[Eval Harness] --env-overlay applies to in-process runs only; omit --base-url');
    return 2;
  }
  // Phase 8 stage 1 (D-31): the Python retrieval arm exists only in process.
  if (values['python-retrieval'] && values['base-url']) {
    console.error('[Eval Harness] --python-retrieval applies to in-process runs only; omit --base-url');
    return 2;
  }
  // Plan 08-26: the forced-failure fallback pair modifies the Python retrieval arm.
  if (values['python-retrieval-fail'] && !values['python-retrieval']) {
    console.error('[Eval Harness] --python-retrieval-fail needs --python-retrieval');
    return 2;
  }
  // Phase 8 stage 3 (PYR-03): the Python transformer arm exists only in process too.
  if (values['python-transforms'] && values['base-url']) {
    console.error('[Eval Harness] --python-transforms applies to in-process runs only; omit --base-url');
    return 2;
  }
  if (values.answers && values['no-answers']) {
    console.error('[Eval Harness] --answers and --no-answers exclude each other');
    return 2;
  }
  if (values.answers && values['base-url']) {
    console.error('[Eval Harness] --answers answers with the fake generator; omit --base-url');
    return 2;
  }
  // O-1, D-54: in-process runs answer by default so false answers are scored at answer level; --no-answers is retrieval-only.
  const answers = !values['no-answers'] && (values.answers || !values['base-url']);
  let envOverlay: EnvOverlay | undefined;
  if (envOverlayFlag !== undefined) {
    try {
      envOverlay = loadEnvOverlay(path.resolve(envOverlayFlag));
    } catch (error) {
      if (!(error instanceof OverlayError)) throw error;
      console.error(error.message);
      if (error.names.length > 0) console.error(`[Eval Harness] not allowed in --env-overlay: ${error.names.join(', ')}`);
      return 2;
    }
  }

  const deploymentMode = values['deployment-mode'];
  if (deploymentMode !== 'single-tenant' && deploymentMode !== 'multi-tenant') {
    throw new Error(`--deployment-mode must be single-tenant or multi-tenant, got ${String(deploymentMode)}`);
  }

  const fixtureMode = values['fixture-mode'];
  if (fixtureMode !== 'prechunked' && fixtureMode !== 'ingest') {
    throw new Error(`--fixture-mode must be prechunked or ingest, got ${String(fixtureMode)}`);
  }
  if (fixtureMode === 'ingest' && values['base-url']) {
    throw new Error('--fixture-mode ingest builds the fixture database itself and cannot be combined with --base-url');
  }
  // --routing fixed|tiered sends every document through the queue and the sidecar job function; --force-tier fast|structured|premium
  // pins every page to one tier (D-40).
  const ingestRouting = parseIngestRoutingFlags({ routing: values.routing, 'force-tier': values['force-tier'] });
  if (ingestRouting && fixtureMode !== 'ingest') throw new Error('--routing and --force-tier need --fixture-mode ingest');

  let maxResults: number | undefined;
  if (values['max-results'] !== undefined) {
    maxResults = Number.parseInt(values['max-results'], 10);
    if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > 100) {
      throw new Error('--max-results must be an integer from 1 to 100');
    }
  }

  const embeddingProfileId = values['embedding-profile']?.trim();
  if (embeddingProfileId !== undefined && embeddingProfileId === '') {
    throw new Error('--embedding-profile must not be empty');
  }
  const baseUrl = values['base-url'];
  if (baseUrl && embeddingProfileId) {
    throw new Error('--embedding-profile is only supported for in-process fixture runs (omit --base-url)');
  }

  const runConfigFile = values['run-config']?.trim();
  if (runConfigFile !== undefined && runConfigFile === '') throw new RunConfigError('[Eval Harness] --run-config must not be empty');
  const runConfig = runConfigFile ? loadRunConfig(path.resolve(runConfigFile)) : undefined;
  if (runConfig?.entryProfile === 'voice' && values.answers) {
    throw new RunConfigError('[Eval Harness] a voice entry run config measures retrieval only; omit --answers');
  }
  if (runConfig && baseUrl && Object.keys(runConfig.env).length > 0) {
    throw new RunConfigError('[Eval Harness] a run-config env overlay applies to in-process runs only; omit --base-url or drop its env');
  }
  if (runConfig?.chunkingProfiles?.length && fixtureMode !== 'ingest') throw new RunConfigError(CHUNKING_PROFILES_NEED_INGEST);
  if (runConfig) {
    // The SEC overlay decides the injection report's configuration label (recommended is gated at absolute zero, D-14).
    const security = SEC_LOG_SWITCHES.filter((name) => runConfig.env[name] !== undefined).map((name) => `${name}=${runConfig.env[name]}`);
    if (security.length > 0) console.log(`[Eval Harness] run-config ${runConfig.name} SEC switches: ${security.join(', ')}`);
    // D-39: with the layer on, the in-process run answers every query-LLM call from the fake table.
    const queryLayer = Object.keys(runConfig.env)
      .filter((name) => name.startsWith('RAG_QUERY_') || name.startsWith('RAG_SEMANTIC_CACHE'))
      .map((name) => `${name}=${runConfig.env[name]}`);
    if (queryLayer.length > 0) console.log(`[Eval Harness] run-config ${runConfig.name} query-layer switches: ${queryLayer.join(', ')}`);
  }
  if (liveQueryLlm) {
    const refusal = liveQueryLlmConfigRefusal(
      inProcessEnvPreview(fixtureMode === 'ingest' ? ingestModeRetrievalEnv() : undefined, runConfig?.env, envOverlay?.env),
    );
    if (refusal) {
      console.error(refusal);
      return 2;
    }
  }

  const requestOptions: EvalRequestOptions = {};
  if (maxResults !== undefined) requestOptions.max_results = maxResults;
  if (values.degrade !== undefined) {
    if (values.degrade !== 'drop_top_candidate') throw new Error('--degrade must be drop_top_candidate');
    requestOptions.degrade = values.degrade;
  }
  if (embeddingProfileId) requestOptions.embedding_profile = embeddingProfileId;
  for (const [flag, key] of [['org', 'organization_id'], ['user', 'user_id']] as const) {
    const value = values[flag]?.trim();
    if (value === undefined) continue;
    if (!UUID_RE.test(value)) throw new Error(`--${flag} must be a UUID`);
    requestOptions[key] = value.toLowerCase();
  }

  // Eval check only (D-46): load the table_split documents under another processing profile; such a run is never gated.
  const tableSplitDocType = values['table-split-doc-type']?.trim();
  if (tableSplitDocType !== undefined) {
    if (fixtureMode !== 'ingest' || ingestRouting) throw new Error('--table-split-doc-type needs the inline --fixture-mode ingest');
    const profiles = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'config/rag/processing-profiles.json'), 'utf8')) as {
      profiles: Array<{ doc_type: string }>;
    };
    const docTypes = profiles.profiles.map((profile) => profile.doc_type);
    if (!docTypes.includes(tableSplitDocType)) throw new Error(`--table-split-doc-type must be one of ${docTypes.join(', ')}`);
  }

  const tableHeaderRepeat = values['table-header-repeat']?.trim();
  if (tableHeaderRepeat !== undefined) {
    if (fixtureMode !== 'ingest' || ingestRouting || baseUrl) throw new Error('--table-header-repeat needs the inline --fixture-mode ingest');
    if (tableHeaderRepeat !== 'profile' && tableHeaderRepeat !== 'always') throw new Error('--table-header-repeat must be profile or always');
  }

  if (values['allow-live-cache'] && !values['cache-pairs']) throw new Error('--allow-live-cache needs --cache-pairs');
  let gate = !values['no-gate'];
  if (liveQueryLlm) gate = false;
  if (tableSplitDocType !== undefined || tableHeaderRepeat !== undefined) gate = false;
  if (embeddingProfileId) gate = false;
  // A queued build has its own corpus hash; it is compared with another routing mode by the parser gate, not with the inline baseline.
  if (ingestRouting && values.baseline === undefined) gate = false;
  if (gate && baseUrl && values.baseline === undefined) {
    console.error('[Eval Harness] a --base-url run needs --baseline <live baseline> or --no-gate');
    return 2;
  }
  // Phase 6.2 D-16: a voice entry run is gated against the voice baseline (same noise band), never against the text-chat one.
  const voiceEntry = runConfig?.entryProfile === 'voice';
  if (voiceEntry && values.baseline === undefined && (fixtureMode !== 'prechunked' || baseUrl)) {
    console.log('[Eval Harness] no committed voice baseline for this fixture mode; the relative gate is skipped (pass --baseline)');
    gate = false;
  }
  const baselinePath = path.resolve(values.baseline ?? (voiceEntry ? DEFAULT_VOICE_BASELINE : DEFAULT_BASELINES[fixtureMode]));

  const outDir = path.resolve(values.out as string);
  if (envOverlay) {
    const reportPath = writeOverlayReport(outDir, envOverlay);
    const skipped = envOverlay.notEvaluated.map((entry) => `${entry.name} (${entry.reason})`);
    console.log(`[Eval Harness] env overlay: ${envOverlay.evaluated.length} applied, ${skipped.length} not evaluated; ${reportPath}`);
    if (skipped.length > 0) console.log(`[Eval Harness] not evaluated by the fixture layer: ${skipped.join(', ')}`);
  }
  if (ingestRouting) ingestRouting.ledgerOut = path.join(outDir, 'ingest-ledger.json');
  // Ingest mode scores the golden files it names itself unless --golden says otherwise, so its ingest-only items need no change here.
  const defaultGolden = fixtureMode === 'ingest' ? ingestModeGoldenPaths() : [DEFAULT_GOLDEN];
  const goldenFiles = values.golden !== undefined ? [path.resolve(values.golden)] : defaultGolden.map((file) => path.resolve(REPO_ROOT, file));
  const mergedGolden = mergeGoldenFiles(goldenFiles, path.join(outDir, 'golden.merged.jsonl'));
  // The fixture floor of this mode must have been fitted on the golden set in force for it, also when --golden names a subset of it.
  const fixtureFloorGolden = values['no-fixture-floor'] ? null : goldenInForceSha256(fixtureMode, REPO_ROOT);
  if (fixtureFloorGolden === null) console.log('[Eval Harness] fixture floor: off for this run (--no-fixture-floor)');
  // Date-relative items ("this week") resolve against a pinned instant, the fixture baselines' recording date unless --eval-now says
  // otherwise ("off" keeps the wall clock). In-process runs only: a --base-url server keeps its own clock.
  const evalNow = resolveEvalNow(values['eval-now']);
  if (evalNow !== null) console.log(`[Eval Harness] eval clock: ${evalNow}${baseUrl ? ' (not applied: --base-url runs keep the server clock)' : ''}`);
  // table_split items run only against the isolated tenants of the inline ingest mode; other runs score without them.
  // templated_collection items likewise run only in the inline ingest mode, which loads the templated collection for them.
  const goldenPath =
    fixtureMode === 'ingest' && !ingestRouting
      ? mergedGolden
      : dropTemplatedItems(
          dropTableSplitItems(mergedGolden, path.join(outDir, 'golden.no-table-split.jsonl')),
          path.join(outDir, 'golden.no-templated.jsonl'),
        );
  if (runPython('rag_sidecar.contracts.validate', ['--model', 'GoldenItem', '--jsonl', goldenPath]) !== 0) {
    console.error('[Eval Harness] golden file failed Pydantic validation; nothing was run');
    return 2;
  }
  const goldenManifest =
    goldenManifestFlag !== undefined
      ? path.resolve(goldenManifestFlag)
      : values.golden === undefined
        ? path.resolve(REPO_ROOT, DEFAULT_GOLDEN_MANIFESTS[fixtureMode])
        : undefined;
  if (goldenManifest !== undefined) {
    const verifyArgs = ['verify', ...goldenFiles.flatMap((file) => ['--golden', file]), '--manifest', goldenManifest];
    if (runPython('rag_eval.golden_set', verifyArgs) !== 0) {
      console.error('[Eval Harness] golden files do not match their golden-set manifest; nothing was run');
      return 2;
    }
  }
  const result = await runEval({
    goldenPath,
    corpusDir: path.resolve(values.corpus as string),
    outDir,
    deploymentMode: deploymentMode as DeploymentMode,
    fixtureMode,
    requestOptions,
    tier: baseUrl ? 'live' : 'smoke',
    baseUrl,
    includeDrafts: values['include-drafts'],
    embeddingProfileId,
    ...(ingestRouting ? { ingestRouting } : {}),
    ...(runConfig ? { runConfig } : {}),
    ...(tableSplitDocType ? { tableSplitDocType } : {}),
    ...(tableHeaderRepeat ? { ingestBuildEnv: { RAG_TABLE_HEADER_REPEAT: tableHeaderRepeat } } : {}),
    // Either flag implies include_answer; fixture runs answer with the fake citation generator and score against the fake sidecar.
    ...(values.citations ? { citations: true } : {}),
    ...(values.groundedness ? { groundedness: true } : {}),
    ...(values['python-retrieval'] ? { pythonRetrieval: true } : {}),
    ...(values['python-retrieval-fail'] ? { pythonRetrievalFail: true } : {}),
    ...(values['python-transforms'] ? { pythonTransforms: true } : {}),
    // D-37: the golden cache pairs instead of the item run; cache-pairs.json feeds python -m rag_eval.calibrate cache.
    ...(values['cache-pairs'] ? { cachePairs: true } : {}),
    ...(values['allow-live-cache'] ? { allowLiveCache: true } : {}),
    ...(answers ? { answers: true } : {}),
    ...(ragMode ? { ragMode } : {}),
    ...(envOverlay && Object.keys(envOverlay.env).length > 0 ? { envOverlay: envOverlay.env } : {}),
    ...(liveQueryLlm && liveQueryLlmCap !== undefined ? { liveQueryLlm: { callCap: liveQueryLlmCap } } : {}),
    fixtureFloorGolden,
    evalNow,
  });

  if (liveQueryLlm) {
    const usagePath = result.liveQueryLlmUsagePath ?? path.join(outDir, LIVE_QUERY_LLM_USAGE_FILE);
    if (fs.existsSync(usagePath)) console.log(`[Eval Harness] live query-LLM usage: ${JSON.stringify(JSON.parse(fs.readFileSync(usagePath, 'utf8')))}`);
    if (result.liveQueryLlmStop === 'cap_reached') {
      console.error(`[Eval Harness] live query-LLM run stopped: cap_reached (${liveQueryLlmCap} calls); not scored, no report.json`);
      return 20;
    }
    if (result.liveQueryLlmStop === 'unreachable') {
      console.error('[Eval Harness] live query-LLM run stopped: unreachable (the first calls all failed); not scored, no report.json');
      return 21;
    }
  }

  if (result.cachePairsPath) {
    console.log(`[Eval Harness] wrote cache pairs to ${result.cachePairsPath}`);
    return 0;
  }

  console.log(`[Eval Harness] wrote ${result.itemCount} trace(s) to ${result.tracesPath} (${result.skippedCount} golden item(s) not approved, skipped)`);

  const scoreCode = runPython('rag_eval.runner', [
    'score',
    '--traces',
    result.tracesPath,
    '--golden',
    goldenPath,
    '--manifest',
    result.runPath,
    '--out',
    outDir,
    ...(goldenManifest !== undefined ? ['--golden-manifest', goldenManifest] : []),
  ]);
  if (scoreCode !== 0) return scoreCode;
  console.log(`[Eval Harness] report: ${path.join(outDir, 'report.md')}`);

  if (!gate) return 0;

  const gatesResolution = resolveGatesMode(
    gatesMode,
    {
      fixtureMode,
      live: Boolean(baseUrl),
      customInputs: gatesFlag !== undefined || values.golden !== undefined,
      entryProfile: runConfig?.entryProfile,
    },
    MEASUREMENT_PATH,
    gatesReportOnly,
  );
  if (gatesResolution.source === 'voice_entry') {
    console.log('[Eval Harness] absolute gate mode report: a voice entry run measures retrieval only and no voice tier is measured; --gates-mode enforce|report overrides');
  }
  if (gatesResolution.source === 'measured_tier') {
    const reportOnly = gatesResolution.reportOnly.length > 0 ? ` with report-only ${gatesResolution.reportOnly.join(',')}` : '';
    console.log(
      `[Eval Harness] absolute gate mode ${gatesResolution.mode}${reportOnly}: the mode ${path.relative(REPO_ROOT, MEASUREMENT_PATH)} records for tier ${gatesResolution.tier} (pr-smoke runs it so); --gates-mode enforce|report overrides`,
    );
  }

  const gateCode = runPython('rag_eval.gate', [
    '--report',
    path.join(outDir, 'report.json'),
    '--baseline',
    baselinePath,
    '--noise',
    NOISE_PATH,
    '--out',
    outDir,
    ...(goldenManifest !== undefined ? ['--manifest', goldenManifest] : []),
    '--gates',
    gatesFile,
    ...(gatesResolution.mode !== undefined ? ['--gates-mode', gatesResolution.mode] : []),
    ...(gatesResolution.reportOnly.length > 0 ? ['--gates-report-only', gatesResolution.reportOnly.join(',')] : []),
  ]);
  console.log(`[Eval Harness] gate: ${path.join(outDir, 'gate.md')}`);
  return gateCode;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    if (error instanceof RunConfigError) {
      console.error(error.message);
      if (error.names.length > 0) console.error(`[Eval Harness] not allowed in run-config env: ${error.names.join(', ')}`);
      process.exit(2);
    }
    console.error(`[Eval Harness] FAILED: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(3);
  },
);
