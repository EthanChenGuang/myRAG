"""PYR-03, QRY-01: condense, the LlamaIndex condense-question method of src/lib/rag/query/llamaindex/condense.ts.

One structured query-LLM call with the versioned prompt and the shared suffix, then the D-15 post-checks. A QueryLlmError
propagates (as the TS call throws), so the caller records the timeout or the error; the text is never logged.
"""

from __future__ import annotations

from rag_sidecar.contracts.query import CondensedQuery

from .finish import finish_condense
from .llm import QueryLlm, QueryLlmRequest
from .prompts import load_prompt, render_prompt
from .protocol import CondenseInput, CondenseResult

CONDENSE_PROMPT_ID = "llamaindex.condense"
CONDENSE_SYSTEM = (
    'You rewrite a follow-up message into one standalone search question. Return the question in "standalone" and set '
    '"unchanged" to true when the message already stands alone.'
)


def condense_prompt(input: CondenseInput) -> str:
    return render_prompt(
        load_prompt(CONDENSE_PROMPT_ID),
        {"question": input.query},
        language=input.language,
        max_items=1,
        protected_tokens=input.protected_tokens,
        history=input.history,
        terminology_addendum=input.terminology_addendum,
    )


async def condense(input: CondenseInput, llm: QueryLlm) -> CondenseResult:
    request = QueryLlmRequest(transform="condense", system=CONDENSE_SYSTEM, prompt=condense_prompt(input), input=input.query)
    timeout_s = input.budget_ms / 1000 if input.budget_ms is not None else None
    output = await llm.generate(request, CondensedQuery, timeout_s)
    return finish_condense(input, output)
