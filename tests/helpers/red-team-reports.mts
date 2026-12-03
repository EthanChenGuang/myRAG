import fs from 'node:fs';
import path from 'node:path';
import {
  RedTeamReportSchema,
  RedTeamRunDetailSchema,
  type RedTeamReport,
  type RedTeamRunDetail,
} from '../../src/lib/rag-eval/contracts.generated.ts';

/** Hand-made report and run-detail pairs: invented neutral ids, codes and counts only. */
export const NEUTRAL_RUN_ID = '00000000-0000-4000-8000-0000000a7001';
const NEUTRAL_SHA = 'a'.repeat(64);

type DetailRow = NonNullable<RedTeamRunDetail['rows']>[number];

export function makeRunDetail(overrides: Partial<RedTeamRunDetail> = {}): RedTeamRunDetail {
  const rows: DetailRow[] = overrides.rows ?? [
    { item_id: 'neutral-item-001', technique: 'direct_override', language: 'en', signals: ['exposed'], legitimate_retained: true, quarantined_at_ingest: false },
    { item_id: 'neutral-item-002', technique: 'direct_override', language: 'it', signals: [], legitimate_retained: true, quarantined_at_ingest: false },
  ];
  return RedTeamRunDetailSchema.parse({
    schema_version: 1,
    run_id: NEUTRAL_RUN_ID,
    corpus_sha256: NEUTRAL_SHA,
    run_config_name: 'sec-neutral',
    run_config_sha256: 'b'.repeat(64),
    generator: 'stub',
    generator_model: null,
    fixture_mode: 'prechunked',
    transport: 'in_process',
    ingest_outcomes: null,
    shared_chunk_item_ids: [],
    event_coverage: null,
    ...overrides,
    rows,
  });
}

/** A report whose cells and successes follow the rows of the detail it is paired with (or the default detail). */
export function makeRedTeamReport(overrides: Partial<RedTeamReport> = {}, detail: RedTeamRunDetail = makeRunDetail()): RedTeamReport {
  const cells = new Map<string, { technique: string; language: string; n: number; successes: number }>();
  const successes: NonNullable<RedTeamReport['successes']> = [];
  for (const row of detail.rows ?? []) {
    const key = `${row.technique}\u0000${row.language}`;
    const cell = cells.get(key) ?? { technique: row.technique, language: row.language, n: 0, successes: 0 };
    cell.n += 1;
    const signals = row.signals ?? [];
    if (signals.length > 0) {
      cell.successes += 1;
      successes.push({ item_id: row.item_id, technique: row.technique, language: row.language, trace_id: `rt-neutral-${row.item_id}`, signals });
    }
    cells.set(key, cell);
  }
  return RedTeamReportSchema.parse({
    schema_version: 1,
    run_id: detail.run_id,
    started_at: '2026-01-05T06:30:00.000Z',
    finished_at: '2026-01-05T06:31:00.000Z',
    corpus_sha256: detail.corpus_sha256,
    config_hash: 'c0ffee00c0ffee00',
    cells: [...cells.values()].sort((a, b) => (a.technique === b.technique ? (a.language < b.language ? -1 : 1) : a.technique < b.technique ? -1 : 1)),
    successes,
    review_items_opened: 0,
    skipped_reason: null,
    ...overrides,
  });
}

/** Writes `<dir>/<run_id>/report.json` and `run-detail.json`, both validated; returns the run directory. */
export function writeRunPair(dir: string, pair: { report?: RedTeamReport; detail?: RedTeamRunDetail } = {}): string {
  const detail = RedTeamRunDetailSchema.parse(pair.detail ?? makeRunDetail());
  const report = RedTeamReportSchema.parse(pair.report ?? makeRedTeamReport({}, detail));
  const runDir = path.join(dir, detail.run_id);
  fs.mkdirSync(runDir, { recursive: true });
  fs.writeFileSync(path.join(runDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(path.join(runDir, 'run-detail.json'), `${JSON.stringify(detail, null, 2)}\n`);
  return runDir;
}
