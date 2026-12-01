import { afterEach, describe, expect, it, vi } from 'vitest';

// Review 06.1 H1: revoke exits 1 while any serving path of a tainted version remains, not only the active slot.

const hoisted = vi.hoisted(() => ({ slots: [] as Record<string, unknown>[] }));

vi.mock('@/lib/rag/embeddings/finetune-ops', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/embeddings/finetune-ops')>();
  return {
    ...actual,
    revokeConsent: async (tenantKey: string) => ({
      ok: true,
      tenantKey,
      taintedVersions: ['ft-widget-model-001'],
      slots: hoisted.slots,
      artifactUris: [],
      deactivatedBindings: [],
    }),
  };
});

const TENANT = 'u:11111111-1111-4111-8111-111111111111';

async function revoke(): Promise<{ code: number; text: string }> {
  const { main } = await import('@/lib/rag/embeddings/cli');
  const lines: string[] = [];
  const code = await main(['ft-consent', 'revoke', TENANT], { out: (l) => lines.push(l), err: (l) => lines.push(l) }, undefined, {
    finetuneEnabled: () => true,
  });
  return { code, text: lines.join('\n') };
}

describe('ft-consent revoke exit code (review 06.1 H1)', () => {
  afterEach(() => {
    hoisted.slots = [];
  });

  it('exits 1 when a tainted slot is still backfilling after the revoke', async () => {
    hoisted.slots = [{ slot: 'ft-a-1024', versionId: 'ft-widget-model-001', active: false, rollbackTarget: false, status: 'backfilling' }];
    const { code, text } = await revoke();
    expect(code).toBe(1);
    expect(text).toContain('still backfilling');
  });

  it('exits 0 when the tainted slot was stopped (available) and nothing is active', async () => {
    hoisted.slots = [{ slot: 'ft-a-1024', versionId: 'ft-widget-model-001', active: false, rollbackTarget: false, status: 'available' }];
    const { code, text } = await revoke();
    expect(code).toBe(0);
    expect(text).toContain('stopped');
  });

  it('exits 1 for a tainted version on the active slot', async () => {
    hoisted.slots = [{ slot: 'ft-a-1024', versionId: 'ft-widget-model-001', active: true, rollbackTarget: false, status: 'active' }];
    expect((await revoke()).code).toBe(1);
  });
});
