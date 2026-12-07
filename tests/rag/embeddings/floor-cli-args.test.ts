import { describe, expect, it } from 'vitest';
import { USAGE, main, parseEmbeddingArgs } from '@/lib/rag/embeddings/cli';

const PROFILE = 'openai-3-small-1536';

function capture(): { io: { out: (line: string) => void; err: (line: string) => void }; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return { io: { out: (line) => out.push(line), err: (line) => err.push(line) }, out, err };
}

describe('rag:embedding floor argument parsing', () => {
  it('parses record-floor, rollback-floor and floor-status', () => {
    expect(parseEmbeddingArgs(['record-floor', 'evidence.json', '--profile', PROFILE])).toEqual({
      ok: true,
      command: 'record-floor',
      profileId: PROFILE,
      evidencePath: 'evidence.json',
    });
    expect(parseEmbeddingArgs(['rollback-floor', '--profile', PROFILE])).toEqual({ ok: true, command: 'rollback-floor', profileId: PROFILE });
    expect(parseEmbeddingArgs(['floor-status'])).toEqual({ ok: true, command: 'floor-status', json: false });
    expect(parseEmbeddingArgs(['floor-status', '--json'])).toEqual({ ok: true, command: 'floor-status', json: true });
  });

  it.each([
    [['record-floor']],
    [['record-floor', '--profile', PROFILE]],
    [['record-floor', 'evidence.json']],
    [['record-floor', 'evidence.json', '--profile']],
    [['record-floor', 'evidence.json', '--profile', 'Not A Profile']],
    [['record-floor', 'evidence.json', '--profile', PROFILE, '--force', 'yes']],
    [['rollback-floor']],
    [['rollback-floor', '--profile', 'BAD ID']],
    [['rollback-floor', '--profile', PROFILE, '--extra', 'x']],
    [['floor-status', '--yaml']],
    [['floor-status', '--json', '--json']],
  ])('refuses %j', (argv) => {
    const parsed = parseEmbeddingArgs(argv);
    expect(parsed.ok).toBe(false);
  });

  it('wrong arguments exit 2 after the usage, which names the three commands', async () => {
    for (const argv of [['record-floor'], ['rollback-floor'], ['floor-status', '--yaml']]) {
      const { io, err } = capture();
      expect(await main(argv, io)).toBe(2);
      expect(err.at(-1)).toBe(USAGE);
    }
    expect(USAGE).toContain('record-floor <evidence.json> --profile <profileId>');
    expect(USAGE).toContain('rollback-floor --profile <profileId>');
    expect(USAGE).toContain('floor-status [--json]');
  });
});
