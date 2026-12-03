import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ConsensusRecordSchema,
  GoldenReviewConfigSchema,
  JudgeRecordSchema,
  JudgeVerdictSchema,
  OwnerDecisionFileSchema,
  PrepareReportSchema,
  ReviewLedgerEntrySchema,
  ReviewPacketSchema,
  ReviewQueueSchema,
  ReviewReportSchema,
} from '@/lib/rag-eval/contracts.generated';

const ROOT = path.resolve(__dirname, '..', '..');
const fixture = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'contracts', 'samples.json'), 'utf8'),
) as {
  samples: Record<string, Record<string, unknown>>;
  variants: Record<string, { model: string; value: Record<string, unknown> }>;
};

type Parser = { safeParse: (value: unknown) => { success: boolean } };

const SCHEMAS: Record<string, Parser> = {
  GoldenReviewConfig: GoldenReviewConfigSchema,
  ReviewPacket: ReviewPacketSchema,
  JudgeVerdict: JudgeVerdictSchema,
  JudgeRecord: JudgeRecordSchema,
  ConsensusRecord: ConsensusRecordSchema,
  ReviewQueue: ReviewQueueSchema,
  OwnerDecisionFile: OwnerDecisionFileSchema,
  ReviewLedgerEntry: ReviewLedgerEntrySchema,
  ReviewReport: ReviewReportSchema,
  PrepareReport: PrepareReportSchema,
};

describe('golden cross-review samples parse with the generated Zod schemas', () => {
  for (const [name, schema] of Object.entries(SCHEMAS)) {
    it(`${name} sample parses`, () => {
      expect(schema.safeParse(fixture.samples[name]).success).toBe(true);
    });
  }

  it('the golden review variants parse', () => {
    const variants = Object.entries(fixture.variants).filter(([key]) => key.startsWith('JudgeVerdict:') || key.startsWith('JudgeRecord:'));
    expect(variants.length).toBeGreaterThan(0);
    for (const [, variant] of variants) {
      expect(SCHEMAS[variant.model].safeParse(variant.value).success).toBe(true);
    }
  });
});

describe('JudgeVerdict refuses what the contract forbids', () => {
  const verdict = fixture.samples.JudgeVerdict as Record<string, Record<string, unknown>>;

  it('refuses an unknown criterion value', () => {
    const bad = { ...verdict, natural_question: { ...verdict.natural_question, value: 'maybe' } };
    expect(JudgeVerdictSchema.safeParse(bad).success).toBe(false);
  });

  it('refuses an unknown field', () => {
    expect(JudgeVerdictSchema.safeParse({ ...verdict, comment: 'free text' }).success).toBe(false);
  });

  it('refuses a reason longer than 300 characters', () => {
    const bad = { ...verdict, evidence_supports: { value: 'yes', reason: 'x'.repeat(301) } };
    expect(JudgeVerdictSchema.safeParse(bad).success).toBe(false);
  });

  it('refuses more than two proposed corrections', () => {
    const corrections = verdict.proposed_corrections as unknown as unknown[];
    const bad = { ...verdict, proposed_corrections: [...corrections, corrections[0]] };
    expect(JudgeVerdictSchema.safeParse(bad).success).toBe(false);
  });
});

describe('OwnerDecisionFile has no text field', () => {
  const file = fixture.samples.OwnerDecisionFile as { decisions: Record<string, unknown>[] };

  it('refuses a free-text note on a decision', () => {
    const bad = { ...file, decisions: [{ ...file.decisions[0], note: 'free text' }] };
    expect(OwnerDecisionFileSchema.safeParse(bad).success).toBe(false);
  });

  it('refuses an unknown choice', () => {
    const bad = { ...file, decisions: [{ ...file.decisions[0], choice: 'approve' }] };
    expect(OwnerDecisionFileSchema.safeParse(bad).success).toBe(false);
  });
});

describe('GoldenReviewConfig pins the router policy values', () => {
  const config = fixture.samples.GoldenReviewConfig as { judges: Record<string, unknown>[] };

  it('refuses a router judge that allows fallbacks or data collection', () => {
    const router = config.judges[2];
    for (const patch of [{ allow_fallbacks: true }, { data_collection: 'allow' }, { require_parameters: false }]) {
      const bad = { ...config, judges: [config.judges[0], config.judges[1], { ...router, ...patch }] };
      expect(GoldenReviewConfigSchema.safeParse(bad).success).toBe(false);
    }
  });
});
