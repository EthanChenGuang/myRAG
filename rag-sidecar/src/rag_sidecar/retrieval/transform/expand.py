"""PYR-03, QRY-02: expand, the LlamaIndex QueryFusionRetriever query generation of src/lib/rag/query/llamaindex/expand.ts.

Asks for `max_items` queries (the original is added by the caller), then `finish_expand` keeps, in order, the ones that pass
the shared post-checks. The text is never logged.
"""

from __future__ import annotations

from rag_sidecar.contracts.query import QueryVariants

from .finish import finish_expand
from .llm import QueryLlm
from .native import call_native
from .prompts import load_prompt, render_prompt
from .protocol import ExpandInput, ExpandResult, NativeTransformSkip

EXPAND_PROMPT_ID = "llamaindex.fusion"


def expand_prompt(input: ExpandInput) -> str:
    max_items = max(0, input.max_items)
    return render_prompt(
        load_prompt(EXPAND_PROMPT_ID),
        {"num_queries": str(max_items), "query": input.query},
        language=input.language,
        max_items=max_items,
        protected_tokens=input.protected_tokens,
    )


async def expand(input: ExpandInput, llm: QueryLlm) -> ExpandResult:
    if max(0, input.max_items) == 0:
        return ExpandResult(variants=[], skipped=[])
    output = await call_native(llm, "expand", expand_prompt(input), input.query, QueryVariants, input.budget_ms)
    if isinstance(output, NativeTransformSkip):
        return ExpandResult(variants=[], skipped=[output])
    return finish_expand(input, output.queries)
