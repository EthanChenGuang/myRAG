"""Exit codes of `python -m rag_eval.golden_review` and the exceptions that map to them.

0 done; 2 invalid input or contract (also a batch call the provider refused as a bad request, another 4xx); 3 stopped
at the budget; 4 a judge or the translator cannot be served (fail closed): no endpoint under the provider policy, the
provider refused the credential or the billing (401, 402 or 403: the run stops before the next request and that answer
counts as no attempt of the item), a batch call failed at the rate limit, on the provider's side or in the connection,
or a judge run sent requests and got no verdict from any of them; 5 a prompt hash differs from the configuration; 6 a
path is not private. SDK errors are reported by call, class name and status code only.

Exit 4 is used for 401, 402 and 403 because `credential-check` already reports an unaccepted credential with exit 4,
and because, like a missing endpoint, nothing the item holds can change the answer: the run is stopped and the next
run starts every item with the attempts it had.
"""

from pydantic import ValidationError

from rag_eval.draft.writer import PrivatePathError
from rag_eval.golden_io import UnsafeWriteTarget
from rag_eval.golden_review.budget import BudgetStop, BudgetUnenforceable
from rag_eval.golden_review.config import ConfigError, PromptMismatch
from rag_eval.golden_review.store import InputError

EXIT_OK = 0
EXIT_INVALID = 2
EXIT_BUDGET = 3
EXIT_UNAVAILABLE = 4
EXIT_PROMPT = 5
EXIT_NOT_PRIVATE = 6
STOP_RUN_STATUSES = frozenset({401, 402, 403})


class JudgeUnavailable(RuntimeError):
    """A judge cannot be served under the configured provider policy; nothing is sent another way."""


class NotAvailable(RuntimeError):
    """The command is not part of this build."""


def exit_code_for(exc: BaseException) -> int | None:
    if isinstance(exc, (PrivatePathError, UnsafeWriteTarget)):
        return EXIT_NOT_PRIVATE
    if isinstance(exc, PromptMismatch):
        return EXIT_PROMPT
    if isinstance(exc, JudgeUnavailable):
        return EXIT_UNAVAILABLE
    if isinstance(exc, BudgetStop):
        return EXIT_BUDGET
    if isinstance(exc, (ConfigError, InputError, ValidationError, BudgetUnenforceable, NotAvailable, ValueError)):
        return EXIT_INVALID
    return None


def message_for(exc: BaseException) -> str:
    """The message printed for a mapped exception: the class name and, for the tool's own errors, their text, which
    never holds item text. A pydantic error prints its error count only (its text can echo input values)."""
    if isinstance(exc, ValidationError):
        return f"{exc.title}: {exc.error_count()} validation error(s)"
    own = type(exc).__module__.startswith("rag_eval.golden_review")
    if own or isinstance(exc, (PrivatePathError, UnsafeWriteTarget, BudgetUnenforceable)):
        return f"{type(exc).__name__}: {exc}"
    return type(exc).__name__
