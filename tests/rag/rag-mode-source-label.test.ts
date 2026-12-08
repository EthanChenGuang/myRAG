import { describe, expect, it } from 'vitest';
import { RAG_MODE_CONFIGS } from '@/lib/rag-mode';

// N1: the source label follows the answer language; the prompt must not steer an English or Italian answer to "Fuente:".
describe.each(['strict', 'balanced'] as const)('%s wrapper source label rule', (mode) => {
  const wrapper = RAG_MODE_CONFIGS[mode].systemPromptWrapper as string;

  it('names the English, Italian and Chinese labels', () => {
    expect(wrapper).toContain('"**Source:**" in English');
    expect(wrapper).toContain('"**Fonte:**" in Italian');
    expect(wrapper).toContain('"**来源：**" in Chinese');
  });

  it('no longer lists the Spanish label first with English as the only alternative', () => {
    expect(wrapper).not.toContain('use "**Fuente:**" for Spanish, "**Source:**" for English');
  });

  it('tells the model never to use a label in another language', () => {
    expect(wrapper).toMatch(/same language as your answer/i);
  });
});
