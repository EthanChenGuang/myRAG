import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test, vi } from 'vitest';
import {
  CORPUS_DIR,
  V2_ALL_OFF_PATH,
  ARM_ITEM_IDS,
  PYTHON_RUNTIME,
  goldenLines,
  tmpDirs,
  makeTmpDir,
  armGoldenPath,
  readTraces,
} from './helpers/eval-python-arm-shared';

describe('the --python-retrieval arm of runEval (plan 08-04)', () => {
  afterAll(() => {
    for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
  });

  test('every item is served by the Python core and the accounting file records it', async () => {
    expect([...goldenLines.keys()].sort()).toEqual([...ARM_ITEM_IDS].sort());
    vi.resetModules();
    const { runEval } = await import('../eval/harness/run-eval.mts');
    const { loadRunConfig } = await import('../eval/harness/run-config.mts');
    const outDir = makeTmpDir('eval-python-arm-out-');
    const result = await runEval({
      goldenPath: armGoldenPath(),
      corpusDir: CORPUS_DIR,
      outDir,
      deploymentMode: 'single-tenant',
      runConfig: loadRunConfig(V2_ALL_OFF_PATH),
      pythonRetrieval: true,
    });
    expect(result.edgeErrors).toBe(0);
    const accounting = JSON.parse(fs.readFileSync(path.join(outDir, 'python-retrieval.json'), 'utf8'));
    expect(accounting).toEqual({ worker_calls: 4, python_traces: 4, search_without_python: 0 });
    const traces = readTraces(result.tracesPath);
    expect(traces).toHaveLength(4);
    for (const trace of traces) expect(trace.stage_status[PYTHON_RUNTIME]).toBe('ok');
  });

  test('a session whose delegate was removed before the loop makes runEval reject with the accounting mismatch', async () => {
    vi.resetModules();
    const harness = await import('../eval/harness/run-eval.mts');
    const session = await harness.prepareInProcessEval({
      corpusDir: CORPUS_DIR,
      deploymentMode: 'single-tenant',
      envOverrides: { RAG_PIPELINE: 'v2' },
      pythonRetrieval: true,
    });
    // Imported after the session applied its env: the app modules read the env once, at first import.
    const depsModule = await import('../src/lib/rag/deps.ts');
    try {
      expect(depsModule.getRagDeps().retrievalCore).toBeTypeOf('function');
      depsModule.setRagDepsForTests({ retrievalCore: undefined });
      const outDir = makeTmpDir('eval-python-arm-out-');
      await expect(
        harness.runEval({
          goldenPath: armGoldenPath(),
          corpusDir: CORPUS_DIR,
          outDir,
          deploymentMode: 'single-tenant',
          retainInProcess: session,
          pythonRetrieval: true,
        }),
      ).rejects.toThrow(/python retrieval accounting mismatch: the Python worker served no call/);
      const accounting = JSON.parse(fs.readFileSync(path.join(outDir, 'python-retrieval.json'), 'utf8'));
      expect(accounting).toEqual({ worker_calls: 0, python_traces: 0, search_without_python: 4 });
    } finally {
      await session.close();
    }
    expect(depsModule.getRagDeps().retrievalCore).toBeUndefined();
  });
});
