/**
 * Child process of tests/rag-db/eval-live-query-llm.test.mts: one in-process runEval with the live query-LLM option and a stub
 * language model (no host is reached). Each in-process session needs its own process (the app modules keep the first edge URL).
 * Usage: node --import tsx tests/helpers/live-query-llm-run.mts <golden.jsonl> <outDir> <callCap> <resultFile>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MockLanguageModelV3 } from 'ai/test';
import type { LanguageModel } from 'ai';
import { runEval } from '../../eval/harness/run-eval.mts';
import { loadRunConfig } from '../../eval/harness/run-config.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function stubAnswer(properties: Record<string, unknown>): unknown {
  if ('standalone' in properties) return { standalone: 'What accuracy does the synthetic instrument have?', unchanged: false, language: null };
  if ('queries' in properties) return { queries: ['synthetic variant question'] };
  if ('questions' in properties) return { questions: ['What is the synthetic weight?', 'What is the synthetic price?'] };
  if ('passage' in properties) return { passage: 'A synthetic passage.' };
  if ('text' in properties) return { target_language: 'en', text: 'synthetic translated question', source_language: null };
  return {};
}

export function stubQueryLanguageModel(): LanguageModel {
  return new MockLanguageModelV3({
    doGenerate: async (options) => {
      const format = options.responseFormat as { type: string; schema?: { properties?: Record<string, unknown> } } | undefined;
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(stubAnswer(format?.schema?.properties ?? {})) }],
        finishReason: { unified: 'stop' as const, raw: 'stop' },
        usage: {
          inputTokens: { total: 11, noCache: 11, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 7, text: 7, reasoning: 0 },
        },
        warnings: [],
      };
    },
  }) as unknown as LanguageModel;
}

async function main(): Promise<void> {
  const [goldenPath, outDir, cap, resultFile] = process.argv.slice(2);
  const model = stubQueryLanguageModel();
  const result = await runEval({
    goldenPath,
    corpusDir: path.join(REPO_ROOT, 'eval/fixtures/corpus'),
    outDir,
    deploymentMode: 'single-tenant',
    runConfig: loadRunConfig(path.join(REPO_ROOT, 'eval/config/runs/query-layer-llamaindex.json')),
    liveQueryLlm: { callCap: Number(cap), languageModelForTests: () => model },
  });
  fs.writeFileSync(
    resultFile,
    JSON.stringify({ itemCount: result.itemCount, liveQueryLlmStop: result.liveQueryLlmStop ?? null, runConfigHash: result.manifest.run_config_hash }),
  );
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  },
);
