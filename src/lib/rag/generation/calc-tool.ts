import { tool, type Tool } from 'ai';
import { CalcRequestSchema, type CalcRequest, type CalcResult } from '@/lib/rag-eval/contracts.generated';
import { operandsInSources, type OperandSources } from '../calc/check';
import { evaluateCalc } from '../calc/evaluate';
import type { CalcTraceHolder } from '../calc/trace-holder';

export const CALCULATE_TOOL_NAME = 'calculate';

const DESCRIPTION =
  'Evaluate a structured calculation exactly: declare each operand with its value, unit and source (the question, or a ' +
  'context block by its alias), then list the steps, each naming its operation and the operands or earlier steps it uses, ' +
  'and name the step that is the result. Take every value and rule from the question or a cited passage. Returns the ' +
  'value of every step and the result, or a rejection reason.';

export interface CalculateToolOptions {
  /** The context-block aliases of this request; a chunk operand must name one of them. */
  aliases: ReadonlySet<string>;
  holder: CalcTraceHolder;
  /**
   * 05.2.1 WR-02: the turn's block texts and question. When given, a result whose operands are not written in their named
   * block (or the question) is rejected as unsourced_operand, whether or not RAG_CALC_CHECK is on.
   */
  sources?: OperandSources;
}

const UNSOURCED: CalcResult = { status: 'rejected', value: null, unit: null, steps: [], reject_reason: 'unsourced_operand' };

const BUILT = new WeakSet<object>();

/** D-65, D-66, D-70: the one calculate tool for chat, embed, eval and voice; it holds no domain knowledge. */
export function buildCalculateTool(options: CalculateToolOptions): Tool<CalcRequest, CalcResult> {
  const aliases = new Set(options.aliases);
  const built = tool({
    description: DESCRIPTION,
    inputSchema: CalcRequestSchema,
    execute: async (input: CalcRequest): Promise<CalcResult> => {
      let result = evaluateCalc(input, { aliases });
      if (result.status === 'ok' && options.sources && !operandsInSources(input, options.sources)) result = { ...UNSOURCED, steps: [] };
      try {
        options.holder.record({ origin: 'tool', request: input, result, anchor_offset: null });
      } catch {
        // the holder never throws; a failure here must not reach the stream
      }
      console.log('[Calc]', { origin: 'tool', status: result.status, reason: result.reject_reason });
      return result;
    },
  });
  BUILT.add(built);
  return built;
}

/** Identity check: an MCP or other tool that only shares the name is never treated as server-executed (T-05.2.1-17). */
export function isServerCalculateTool(candidate: unknown): boolean {
  return typeof candidate === 'object' && candidate !== null && BUILT.has(candidate);
}
