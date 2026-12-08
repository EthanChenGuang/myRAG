"""PYR-03, QRY-06: HyDE, the LlamaIndex HyDEQueryTransform of src/lib/rag/query/llamaindex/hyde.ts with a per-language template.

The passage is an embedding string for the dense leg only (D-06, P-6); `finish_hyde` caps it at a sentence end and applies the
HyDE post-checks. The terminology addendum arrives rendered by TS (D-34). The text is never logged.
"""

from __future__ import annotations

from rag_sidecar.contracts.query import HypotheticalDocument

from .finish import finish_hyde
from .llm import QueryLlm
from .native import call_native
from .prompts import load_prompt, render_prompt
from .protocol import HydeInput, HydeResult, NativeTransformSkip



def hyde_prompt_id(language: str) -> str:
    """One versioned HyDE template per plan language (`llamaindex.hyde.<code>`); an unknown id fails in `load_prompt`."""
    return f"llamaindex.hyde.{language}"


def hyde_prompt(input: HydeInput) -> str:
    return render_prompt(
        load_prompt(hyde_prompt_id(input.language)),
        {"context_str": input.query},
        language=input.language,
        max_items=1,
        protected_tokens=input.protected_tokens,
        terminology_addendum=input.terminology_addendum,
    )


async def hyde(input: HydeInput, llm: QueryLlm) -> HydeResult:
    output = await call_native(llm, "hyde", hyde_prompt(input), input.query, HypotheticalDocument, input.budget_ms)
    if isinstance(output, NativeTransformSkip):
        return HydeResult(variant=None, truncated=False, skipped=[output])
    return finish_hyde(input, output.passage)
