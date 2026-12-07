import { afterEach, describe, expect, test } from 'vitest';
import { resetRagConfigForTests } from '@/lib/rag/config';
import { parseRetrievalFilters } from '@/lib/rag/query/filters';
import { versionScopeArg } from '@/lib/rag/backend/pgvector';
import { installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

const D = '2024-06-15';
const ON = { asOfFilter: true } as const;
const OFF = { asOfFilter: false } as const;

/** Today's answer for a body carrying `asOf`, recorded before plan 09-19. */
const OFF_ANSWER = { ok: false, details: [{ path: 'asOf', message: "Unrecognized key(s) in object: 'asOf'" }] };

const BODIES: unknown[] = [
  undefined,
  {},
  { docTypes: ['contract_legal'], languages: ['en'] },
  { sources: ['config_upload'], dateRange: { from: '2024-01-01', to: '2024-12-31' } },
  { versions: 'all' },
  { versions: { from: '2024-01-01' } },
  { versions: 'current' },
  { documentIds: [] },
  { tenant: 'x' },
];

afterEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
});

describe('as-of key while the switch is not effective', () => {
  test('a body with asOf gets exactly the unrecognised-key answer of today', () => {
    expect(parseRetrievalFilters({ asOf: D }, OFF)).toEqual(OFF_ANSWER);
    expect(parseRetrievalFilters({ asOf: D })).toEqual(OFF_ANSWER);
  });

  test('the default reads the effective switch: RAG_AS_OF_FILTER without RAG_VERSION_SCOPE stays off', () => {
    installDeps({ ragEnv: () => ({ RAG_AS_OF_FILTER: 'true', RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' }) });
    expect(parseRetrievalFilters({ asOf: D })).toEqual(OFF_ANSWER);
  });

  test('the default reads the effective switch: with its needs met the key is accepted', () => {
    installDeps({
      ragEnv: () => ({ RAG_AS_OF_FILTER: 'true', RAG_VERSION_SCOPE: 'true', RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' }),
    });
    expect(parseRetrievalFilters({ asOf: D })).toEqual({ ok: true, filters: { versionScope: { from: D, to: D }, asOf: D } });
  });

  test('every body without asOf parses to the same value in both switch states', () => {
    for (const body of BODIES) {
      expect(parseRetrievalFilters(body, ON), JSON.stringify(body)).toEqual(parseRetrievalFilters(body, OFF));
    }
  });
});

describe('as-of key while the switch is effective', () => {
  test('the date becomes the one-day version range plus the marker', () => {
    expect(parseRetrievalFilters({ asOf: D }, ON)).toEqual({ ok: true, filters: { versionScope: { from: D, to: D }, asOf: D } });
  });

  test('the parsed scope reaches the search RPC as the range from D to D through the unchanged versionScopeArg', () => {
    const parsed = parseRetrievalFilters({ asOf: D }, ON);
    expect(parsed.ok && versionScopeArg(parsed.filters?.versionScope)).toEqual({ mode: 'range', from: D, to: D });
  });

  test('asOf together with attributes parses when both switches are effective', () => {
    expect(parseRetrievalFilters({ asOf: D, attributes: { alpha_code: ['x1'] } }, { asOfFilter: true, attributeFilter: 'hard' })).toEqual({
      ok: true,
      filters: { attributes: { alpha_code: ['x1'] }, versionScope: { from: D, to: D }, asOf: D },
    });
  });

  test('asOf together with other filters keeps them', () => {
    expect(parseRetrievalFilters({ asOf: D, languages: ['en'] }, ON)).toEqual({
      ok: true,
      filters: { languages: ['en'], versionScope: { from: D, to: D }, asOf: D },
    });
  });
});
