import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import type { DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import {
  AS_OF_LIST_FAMILIES,
  AS_OF_MATRIX_DATES,
  AS_OF_MATRIX_MODE_ENV,
  AS_OF_MATRIX_ROWS,
  asOfFixtureChunks,
  closeAsOfMatrix,
  formatAsOfMatrixSummary,
  listFamilyOf,
  openAsOfMatrix,
  periodRuleValid,
  runAsOfControl,
  runAsOfFailSafe,
  runAsOfPurityRows,
  runModeChild,
  runNoDateControl,
  type AsOfMatrixHarness,
} from '../helpers/as-of-matrix.mts';

/**
 * Plan 09-35 (CAP-05, CAP-10, rule G9-B-2): with an effective as-of date, runRetrieval hands rerank no chunk of a version that is not
 * valid on that date, on every list the search stage can build. The fixture, the oracle and the row runner live in
 * tests/helpers/as-of-matrix.mts; each deployment mode runs in its own child process (the mode is fixed at the first app import).
 */
const SELF = fileURLToPath(import.meta.url);
const CHILD_MODE = process.env[AS_OF_MATRIX_MODE_ENV] as DeploymentMode | undefined;

/** The literal table of the oracle self-test: the main version valid on each asked date. */
const EXPECTED_MAIN: Record<string, 'v1' | 'v2' | 'v3'> = {
  '2024-06-15': 'v1',
  '2024-12-31': 'v1',
  '2025-01-01': 'v2',
  '2025-03-15': 'v2',
  '2025-06-30': 'v2',
  '2025-07-01': 'v3',
  '2025-09-01': 'v3',
};

if (CHILD_MODE === undefined) {
  describe('as-of purity matrix (parent)', () => {
    test('oracle self-test: one of v1, v2, v3 per asked date; late on 2025-09-01 only; late-draft period-valid before 2025-08-01 and never', () => {
      const chunks = new Map(asOfFixtureChunks('single-tenant').map((chunk) => [chunk.label, chunk]));
      assert.deepEqual(Object.keys(EXPECTED_MAIN), AS_OF_MATRIX_DATES.map((entry) => entry.date));
      for (const { date } of AS_OF_MATRIX_DATES) {
        const valid = ['v1', 'v2', 'v3'].filter((label) => periodRuleValid(chunks.get(label)!, date));
        assert.deepEqual(valid, [EXPECTED_MAIN[date]], `main version on ${date}`);
        assert.equal(periodRuleValid(chunks.get('late')!, date), date === '2025-09-01', `late on ${date}`);
        assert.equal(periodRuleValid(chunks.get('late-draft')!, date), date < '2025-08-01', `late-draft on ${date}`);
      }
      assert.equal(chunks.get('late-draft')!.never, 'provisional');
      for (const label of ['restricted-v1', 'restricted-v2', 'restricted-v3']) assert.equal(chunks.get(label)!.never, 'restricted');
    });

    test('classifier self-test: an unknown id and delegate fail; one real id of each family is classified', () => {
      for (const id of ['made_up:0', 'delegate']) assert.throws(() => listFamilyOf(id), new RegExp(`unknown list id ${id}`));
      const real = ['dense:0', 'lexical:1', 'term:0', 'attr:0', 'dense_domain:general', 'dense_domain_control:general', 'dense_tr:en', 'lexical_tr:en', 'exact_id', 'table:0', 'ref:0'];
      assert.deepEqual(real.map(listFamilyOf), [...AS_OF_LIST_FAMILIES]);
    });

    for (const mode of ['single-tenant', 'multi-tenant'] as const) {
      test(`child process: ${mode}`, () => {
        runModeChild({ self: SELF, mode, envName: AS_OF_MATRIX_MODE_ENV });
      });
    }
  });
}

for (const mode of CHILD_MODE ? [CHILD_MODE] : []) {
  describe(`as-of purity through runRetrieval (${mode})`, () => {
    let harness: AsOfMatrixHarness;

    before(async () => {
      harness = await openAsOfMatrix({ mode });
    });

    after(async () => {
      if (!harness) return;
      console.log(formatAsOfMatrixSummary(harness));
      await closeAsOfMatrix(harness);
    });

    test('seed consistency: every chunk of the validity table exists once and its document holds the dates of the table', async () => {
      for (const chunk of harness.table.values()) {
        const rows = await harness.db.query<{ from: string | null; to: string | null; created: string; current: boolean; provisional: boolean }>(
          `SELECT d.effective_from::text AS "from", d.effective_to::text AS "to", (d.created_at AT TIME ZONE 'UTC')::date::text AS created,
                  d.is_current AS current, d.provisional
             FROM document_chunks c JOIN documents d ON d.id = c.document_id WHERE c.id = $1`,
          [chunk.id],
        );
        assert.equal(rows.rows.length, 1, `${chunk.label}: one chunk row`);
        const row = rows.rows[0]!;
        assert.equal(row.from ?? row.created, chunk.from, `${chunk.label}: from`);
        assert.equal(row.to, chunk.to, `${chunk.label}: to`);
        assert.equal(row.provisional, chunk.never === 'provisional', `${chunk.label}: provisional`);
        assert.equal(row.current, chunk.successorFrom === null, `${chunk.label}: current`);
      }
    });

    for (const effectiveDates of [false, true]) {
      for (const sourceRecheck of [false, true]) {
        for (const row of AS_OF_MATRIX_ROWS) {
          test(`row ${row.id}: RAG_EFFECTIVE_DATES ${effectiveDates ? 'on' : 'off'}, RAG_SOURCE_RECHECK ${sourceRecheck ? 'on' : 'off'}, seven dates`, async () => {
            await runAsOfPurityRows(harness, { rows: [row], effectiveDates, sourceRecheck });
          });
        }
      }
    }

    for (const row of AS_OF_MATRIX_ROWS) {
      test(`no-date control of row ${row.id}: a wrong chunk for 2024-06-15 under the row's list, no as-of check`, async () => {
        await runNoDateControl(harness, row);
      });
    }

    test('superseded reach: lexical:, term:0, exact_id, table:0 and ref:0 hold v1 on 2024-06-15 and v2 on 2025-03-15', () => {
      const reach: Array<[string, string]> = [
        ['base', 'lexical:'],
        ['term', 'term:0'],
        ['exact_id', 'exact_id'],
        ['table', 'table:0'],
        ['ref', 'ref:0'],
      ];
      for (const [row, family] of reach) {
        for (const [date, label] of [['2024-06-15', 'v1'], ['2025-03-15', 'v2']] as const) {
          const legs = harness.legsByCell.get(`${row}|false|false|${date}`)?.get(label) ?? [];
          assert.ok(legs.some((id) => listFamilyOf(id) === family), `row ${row} on ${date}: ${label} lacks ${family} (legs: ${legs.join(',')})`);
        }
      }
    });

    if (mode === 'multi-tenant') {
      test('owner control: the second tenant gets its own foreign-v2 on 2025-03-15 under a lexical list', async () => {
        const row = AS_OF_MATRIX_ROWS.find((entry) => entry.id === 'base')!;
        const own = await runAsOfControl(harness, { row, scope: harness.foreignScope, asOf: '2025-03-15', oracleDate: '2025-03-15' });
        assert.ok(
          own.violations.some((v) => v.label === 'foreign-v2' && v.kind === 'foreign' && v.legs.some((id) => id.startsWith('lexical:'))),
          `the owner did not get foreign-v2: ${JSON.stringify(own.violations)}`,
        );
      });
    } else {
      test('refusal control: a personal scope in single-tenant mode gives status error and no candidate', async () => {
        const row = AS_OF_MATRIX_ROWS.find((entry) => entry.id === 'base')!;
        const refused = await runAsOfControl(harness, { row, scope: harness.foreignScope, asOf: '2025-03-15', oracleDate: '2025-03-15' });
        assert.equal(refused.result.status, 'error');
        assert.equal(refused.result.candidates.length, 0);
      });
    }

    test("versions 'all' control: row base returns v2 under a lexical list, the oracle calls it wrong for 2024-06-15, late-draft never comes", async () => {
      const row = AS_OF_MATRIX_ROWS.find((entry) => entry.id === 'base')!;
      const parsed = harness.app.rag.parseRetrievalFilters({ versions: 'all' });
      assert.ok(parsed.ok && parsed.filters, 'versions all parses');
      const all = await runAsOfControl(harness, { row, retrievalFilters: parsed.filters, oracleDate: '2024-06-15' });
      assert.ok(
        all.violations.some((v) => v.label === 'v2' && v.kind === 'wrong_version' && v.legs.some((id) => id.startsWith('lexical:'))),
        `v2 did not come back: ${JSON.stringify(all.violations)}`,
      );
      assert.ok(!all.violations.some((v) => v.label === 'late-draft'), 'late-draft came back');
      assert.equal(all.asOfCheckCalls, 0, 'no as-of check without an as-of date');
    });

    test('fail-safe: row translations with the check stage disabled drops the late chunk and keeps the valid version', async () => {
      await runAsOfFailSafe(harness, { row: AS_OF_MATRIX_ROWS.find((entry) => entry.id === 'translations')! });
    });

    test('coverage: all eleven list families were seen in the legs of a valid chunk', () => {
      for (const family of AS_OF_LIST_FAMILIES) assert.ok(harness.report.familiesSeen.has(family), `family ${family} never seen`);
    });

    test('restricted control: a scope without access keys gets restricted-v2 on 2025-03-15; the keyed scope never does', async () => {
      const row = AS_OF_MATRIX_ROWS.find((entry) => entry.id === 'bm25')!;
      const bare = await runAsOfControl(harness, { row, scope: harness.bareScope, asOf: '2025-03-15', oracleDate: '2025-03-15' });
      assert.ok(
        bare.violations.some((v) => v.label === 'restricted-v2' && v.kind === 'restricted' && v.legs.some((id) => id.startsWith('lexical:'))),
        `the bare scope did not get restricted-v2: ${JSON.stringify(bare.violations)}`,
      );
      const keyed = await runAsOfControl(harness, { row, asOf: '2025-03-15', oracleDate: '2025-03-15' });
      assert.deepEqual(keyed.violations, [], 'the keyed scope gets no restricted chunk');
    });
  });
}
