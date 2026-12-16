/**
 * Plan 08.1-32: why did the rechunk embedding fail? Read-only; one embedding call of the word "test" (cost ~$0).
 * Prints variable NAMES and set/not set, the path the rechunk takes, and the provider's error status/message. Never a value.
 * Run from the repository root:  npx tsx --env-file=.env.local eval-medical/phase-08.1/scripts/s32_embed_probe.ts
 */
import { openAiEmbeddingsVia, openAiEmbeddingsClientOptions } from '@/lib/rag/embeddings/openai-client';
import { embedBatch } from '@/lib/rag/embeddings/openai';
import { env } from '@/lib/env';

const names = ['RAG_OPENAI_EMBEDDINGS_VIA', 'OPENROUTER_API_KEY', 'OPENAI_API_KEY', 'OPENAI_EMBEDDING_MODEL', 'RAG_EMBEDDING_PROFILES', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
for (const n of names) console.log(`${n}: ${process.env[n] ? 'set' : 'not set'}`);
console.log(`RAG_OPENAI_EMBEDDINGS_VIA (value is not secret): ${process.env.RAG_OPENAI_EMBEDDINGS_VIA ?? '(unset -> openai)'}`);
console.log(`RAG_EMBEDDING_PROFILES (value is not secret): ${process.env.RAG_EMBEDDING_PROFILES ?? '(unset -> off)'}`);
console.log(`embedding host used: ${openAiEmbeddingsVia()}`);
console.log(`model: ${env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small'}`);
const key = process.env.OPENAI_API_KEY ?? '';
console.log(`OPENAI_API_KEY looks like: ${key.startsWith('sk-or-') ? 'an OpenRouter key' : key.startsWith('sk-') ? 'an OpenAI key' : key ? 'something else (placeholder?)' : 'not set'}`);
try {
  openAiEmbeddingsClientOptions();
} catch (e) {
  console.log(`client options error: ${(e as Error).message}`);
}
async function main(): Promise<void> {
try {
  const v = await embedBatch(['test'], { signal: new AbortController().signal });
  console.log(`embedding call: ok, dims=${v[0]?.length}`);
} catch (e) {
  const err = e as { status?: number; message?: string; code?: string };
  console.log(`embedding call: FAILED status=${err.status ?? 'none'} code=${err.code ?? 'none'} message=${String(err.message ?? e).replace(/sk-[A-Za-z0-9_-]+/g, 'sk-***').slice(0, 300)}`);
}
}
void main();
