import re
import unicodedata

from rag_sidecar.contracts.golden import GoldSpan


def normalize_text(s: str) -> str:
    folded = unicodedata.normalize("NFKC", s).casefold()
    return "".join(c for c in folded if not c.isspace() and not unicodedata.category(c).startswith("P"))


def chunk_matches_span(document_name: str, chunk_text: str, span: GoldSpan) -> bool:
    quote = normalize_text(span.quote)
    if not quote:
        raise ValueError("span quote normalizes to empty text")
    if document_name.casefold() != span.document.casefold():
        return False
    return quote in normalize_text(chunk_text)


_HAN = "\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff"
_TOKEN = re.compile(rf"[{_HAN}]|[^\W_{_HAN}]+")


def fold_text(s: str) -> str:
    return unicodedata.normalize("NFKC", s).casefold()


def token_spans(folded: str) -> list[tuple[str, int, int]]:
    """Tokens of already folded text with their spans: one token per Han character, else a run of letters and digits."""
    return [(m.group(0), m.start(), m.end()) for m in _TOKEN.finditer(folded)]


def text_tokens(text: str) -> list[str]:
    return [token for token, _, _ in token_spans(fold_text(text))]
