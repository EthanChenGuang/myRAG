import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import type { DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import {
  AS_OF_MATRIX_ROWS,
  closeAsOfMatrix,
  formatAsOfMatrixSummary,
  openAsOfMatrix,
  runAsOfPurityRows,
  runModeChild,
  type AsOfMatrixHarness,
} from '../helpers/as-of-matrix.mts';

/**
 * Plan 09-34 (rule G9-B-2, G34-5): with RAG_VERSION_SCOPE_DENSE=query_time, runRetrieval under an effective as-of date still hands
 * rerank no chunk of a version that is not valid on that date, on every list. The row runner of plan 09-35 (tests/helpers/as-of-matrix.mts,
 * not edited here) runs the all_on row on every date with the switch in its extra environment; a recording document embedder in its
 * extra dependencies shows the decorator ran. Each deployment mode runs in its own child process.
 */
const SELF = fileURLToPath(import.meta.url);
const MODE_ENV = 'VERSION_DENSE_PURITY_MODE';
const CHILD_MODE = process.env[MODE_ENV] as DeploymentMode | undefined;

if (CHILD_MODE === undefined) {
  describe('as-of purity with query-time dense scoring (parent)', () => {
    for (const mode of ['single-tenant', 'multi-tenant'] as const) {
      test(`child process: ${mode}`, () => {
        runModeChild({ self: SELF, mode, envName: MODE_ENV });
      });
    }
  });
}

for (const mode of CHILD_MODE ? [CHILD_MODE] : []) {
  describe(`as-of purity with RAG_VERSION_SCOPE_DENSE=query_time (${mode})`, () => {
    let harness: AsOfMatrixHarness;
    const embedded: string[] = [];
    const extraDeps = {
      documentEmbedder: async (texts: string[]) => {
        embedded.push(...texts);
        return { vectors: texts.map((text) => embedText(text)), model: null };
      },
    };

    before(async () => {
      harness = await openAsOfMatrix({ mode });
    });

    after(async () => {
      if (!harness) return;
      console.log(formatAsOfMatrixSummary(harness));
      await closeAsOfMatrix(harness);
    });

    const allOn = AS_OF_MATRIX_ROWS.find((row) => row.id === 'all_on');

    for (const effectiveDates of [false, true]) {
      for (const sourceRecheck of [false, true]) {
        test(`row all_on: RAG_EFFECTIVE_DATES ${effectiveDates ? 'on' : 'off'}, RAG_SOURCE_RECHECK ${sourceRecheck ? 'on' : 'off'}, every date`, async () => {
          assert.ok(allOn, 'the all_on row exists');
          await runAsOfPurityRows(harness, { rows: [allOn], effectiveDates, sourceRecheck, extraEnv: { RAG_VERSION_SCOPE_DENSE: 'query_time' }, extraDeps });
        });
      }
    }

    test('the decorator ran: at least one superseded text was embedded across the runs, and no wrong-version candidate was counted', () => {
      assert.ok(embedded.length > 0, 'no document embedding happened, so the switch did not act in the runs');
      assert.equal(harness.report.wrongReturned, 0);
      assert.equal(harness.report.wrongHanded, 0);
    });
  });
}
