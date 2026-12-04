import { describe, expect, it } from 'vitest';
import { parseChunkingArgs, USAGE } from '@/lib/rag/chunking/cli';

// Plan 09-01: the parser of the retire, hold, release, usage and purge subcommands. No database.

const HOST = 'db.example.invalid';

describe('rag:chunking retire, hold and release arguments', () => {
  it.each([
    [['retire', 'p-rp-a'], { command: 'retire', profileId: 'p-rp-a', docType: null, actor: null, apply: false, databaseHost: null }],
    [['retire', '--profile', 'p-rp-a'], { command: 'retire', profileId: 'p-rp-a', apply: false }],
    [['retire', 'p-rp-a', '--doc-type', 'general', '--dry-run'], { command: 'retire', docType: 'general', apply: false }],
    [
      ['retire', 'p-rp-a', '--actor', '00000000-0000-4000-8000-0000000000aa', '--apply', '--database-host', HOST],
      { command: 'retire', actor: '00000000-0000-4000-8000-0000000000aa', apply: true, databaseHost: HOST },
    ],
    [['hold', 'p-rp-a', '--reason', 'arm reads it'], { command: 'hold', profileId: 'p-rp-a', reason: 'arm reads it' }],
    [['hold', '--profile', 'p-rp-a', '--doc-type', 'general', '--reason', 'x'], { command: 'hold', profileId: 'p-rp-a', docType: 'general' }],
    [['release', 'p-rp-a'], { command: 'release', profileId: 'p-rp-a', docType: null }],
    [['release', '--profile', 'p-rp-a', '--doc-type', 'product_technical'], { command: 'release', docType: 'product_technical' }],
  ])('accepts %j', (argv, expected) => {
    expect(parseChunkingArgs(argv)).toMatchObject({ ok: true, ...expected });
  });

  it.each([
    [['retire'], 'needs a profile id'],
    [['retire', 'p-rp-a', '--profile', 'p-rp-a'], 'not both'],
    [['retire', 'p-rp-a', '--tenant', 's:default'], 'retire is deployment-wide and takes no --tenant'],
    [['retire', 'p-rp-a', '--dry-run', '--apply', '--database-host', HOST], '--dry-run and --apply exclude each other'],
    [['retire', 'p-rp-a', '--apply'], '--apply needs --database-host'],
    [['retire', 'p-rp-a', '--force'], 'unknown option'],
    [['retire', 'p-rp-a', '--apply', '--apply', '--database-host', HOST], 'given twice'],
    [['retire', 'p-rp-a', '--doc-type', 'general', '--doc-type', 'general'], 'given twice'],
    [['retire', 'p-rp-a', '--actor', 'not-a-uuid'], '--actor needs'],
    [['hold', 'p-rp-a'], 'hold needs --reason'],
    [['hold', 'p-rp-a', '--reason', '   '], 'hold needs --reason'],
    [['release'], 'needs a profile id'],
  ])('rejects %j', (argv, message) => {
    const parsed = parseChunkingArgs(argv);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain(message);
  });

  it('the usage text names the new subcommands and the exit codes', () => {
    for (const fragment of ['-- retire', '-- hold', '-- release', '3 refused by a gate', 'report only']) expect(USAGE).toContain(fragment);
  });
});
