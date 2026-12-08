import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test, vi } from 'vitest';
import {
  CORPUS_DIR,
  V2_ALL_OFF_PATH,
  PYTHON_RUNTIME,
  tmpDirs,
  makeTmpDir,
  armGoldenPath,
  readTraces,
} from './helpers/eval-python-arm-shared';

// Plan 08-26: the fallback pair. Every retrieve call answers 500, the eval seam falls back to TS as the production hand-off does, and
// the accounting requires zero served calls and one forced failure per searched trace.
describe('the --python-retrieval-fail arm of runEval (plan 08-26)', () => {
  afterAll(() => {
    for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
  });

  test('the fallback accounting fails closed', async () => {
    const python = await import('../eval/harness/python-retrieval.mts');
    const skipped = { stage_status: { search: 'ok', python_runtime: 'skipped' } };
    const ok = python.pythonRetrievalFallbackAccounting(0, 2, [skipped, skipped]);
    expect(ok).toEqual({ mode: 'forced_failure', worker_calls: 0, forced_failures: 2, python_traces: 0, skipped_traces: 2, search_without_python: 0 });
    expect(python.pythonRetrievalFallbackAccountingProblem(ok)).toBeNull();
    const served = python.pythonRetrievalFallbackAccounting(1, 1, [skipped, { stage_status: { search: 'ok', python_runtime: 'ok' } }]);
    expect(python.pythonRetrievalFallbackAccountingProblem(served)).toMatch(/served 1 call/);
    expect(python.pythonRetrievalFallbackAccountingProblem(python.pythonRetrievalFallbackAccounting(0, 0, []))).toMatch(/no retrieve call/);
    expect(python.pythonRetrievalFallbackAccountingProblem(python.pythonRetrievalFallbackAccounting(0, 2, [skipped]))).toMatch(/skipped_traces 1 != forced_failures 2/);
    const searchedWithout = python.pythonRetrievalFallbackAccounting(0, 1, [skipped, { stage_status: { search: 'ok' } }]);
    expect(python.pythonRetrievalFallbackAccountingProblem(searchedWithout)).toMatch(/1 trace\(s\) searched without python_runtime/);
  });

  test('--python-retrieval-fail needs --python-retrieval', async () => {
    vi.resetModules();
    const { runEval } = await import('../eval/harness/run-eval.mts');
    const { loadRunConfig } = await import('../eval/harness/run-config.mts');
    await expect(
      runEval({
        goldenPath: armGoldenPath(),
        corpusDir: CORPUS_DIR,
        outDir: makeTmpDir('eval-python-arm-out-'),
        deploymentMode: 'single-tenant',
        runConfig: loadRunConfig(V2_ALL_OFF_PATH),
        pythonRetrievalFail: true,
      }),
    ).rejects.toThrow(/--python-retrieval-fail needs --python-retrieval/);
  });

  test('every item falls back to TS with python_runtime skipped and equals the TS-only run', async () => {
    vi.resetModules();
    const { runEval } = await import('../eval/harness/run-eval.mts');
    const { loadRunConfig } = await import('../eval/harness/run-config.mts');
    const tsDir = makeTmpDir('eval-python-arm-out-');
    const ts = await runEval({
      goldenPath: armGoldenPath(),
      corpusDir: CORPUS_DIR,
      outDir: tsDir,
      deploymentMode: 'single-tenant',
      runConfig: loadRunConfig(V2_ALL_OFF_PATH),
    });
    vi.resetModules();
    const fresh = await import('../eval/harness/run-eval.mts');
    const outDir = makeTmpDir('eval-python-arm-out-');
    const result = await fresh.runEval({
      goldenPath: armGoldenPath(),
      corpusDir: CORPUS_DIR,
      outDir,
      deploymentMode: 'single-tenant',
      runConfig: loadRunConfig(V2_ALL_OFF_PATH),
      pythonRetrieval: true,
      pythonRetrievalFail: true,
    });
    expect(result.edgeErrors).toBe(0);
    const accounting = JSON.parse(fs.readFileSync(path.join(outDir, 'python-retrieval.json'), 'utf8'));
    expect(accounting).toEqual({ mode: 'forced_failure', worker_calls: 0, forced_failures: 4, python_traces: 0, skipped_traces: 4, search_without_python: 0 });
    const traces = readTraces(result.tracesPath);
    const reference = new Map(readTraces(ts.tracesPath).map((trace) => [trace.item_id, trace]));
    expect(traces).toHaveLength(4);
    for (const trace of traces) {
      expect(trace.stage_status[PYTHON_RUNTIME]).toBe('skipped');
      const other = reference.get(trace.item_id);
      expect(other?.stage_status[PYTHON_RUNTIME]).toBeUndefined();
      expect(trace.candidates).toEqual(other?.candidates);
      expect(trace.kept).toEqual(other?.kept);
      expect(trace.context).toEqual(other?.context);
      const { [PYTHON_RUNTIME]: _skipped, ...status } = trace.stage_status;
      expect(status).toEqual(other?.stage_status);
    }
    // Two full eval runs (TS-only, then the forced-failure arm): 77 s on a quiet runner, past 120 s on a loaded one.
  }, 300_000);
});
