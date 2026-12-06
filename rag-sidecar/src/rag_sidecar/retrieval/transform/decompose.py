"""PYR-03, QRY-04: decompose, the LlamaIndex SubQuestionQueryEngine question generation of src/lib/rag/query/llamaindex/decompose.ts.

It only splits, it never answers. The output is read through the lenient wire shape (strings or `{text, filter}` items, at most
16), then `finish_decompose` applies the D-15 cut and checks and, when TS sent required terms, the D-04 completeness repair.
The sub-question filter context (RAG_QUERY_SUBQ_FILTERS, off by default) is not ported: an input carrying its addendum is refused.
"""

from __future__ import annotations

from .finish import DecomposeWire, finish_decompose
from .llm import QueryLlm
from .native import call_native
from .prompts import load_prompt, render_decompose_rules, render_prompt
from .protocol import DEFAULT_POST_CHECK_LIMITS, DecomposeInput, DecomposeResult, NativeTransformSkip, UnsupportedTransformInput

DECOMPOSE_PROMPT_ID = "llamaindex.subq"


def decompose_prompt(input: DecomposeInput) -> str:
    limits = input.limits or DEFAULT_POST_CHECK_LIMITS
    rendered = render_prompt(
        load_prompt(DECOMPOSE_PROMPT_ID),
        {"query_str": input.query},
        language=input.language,
        max_items=limits.max_sub_questions,
        protected_tokens=input.protected_tokens,
    )
    # A-13: template, shared suffix, then the rule block (the filter addendum is not ported).
    return f"{rendered}\n\n{render_decompose_rules(input.language, limits.max_sub_questions)}"


async def decompose(input: DecomposeInput, llm: QueryLlm) -> DecomposeResult:
    if input.subq_filter_addendum != "":
        raise UnsupportedTransformInput("sub-question filters are not served by the Python decompose")
    output = await call_native(llm, "decompose", decompose_prompt(input), input.query, DecomposeWire, input.budget_ms)
    if isinstance(output, NativeTransformSkip):
        return DecomposeResult(variants=[], not_compound=False, skipped=[output])
    return finish_decompose(input, output)
