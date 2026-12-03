"""The owner's page, minimal form (plan 08.1-25): one self-contained, script-free HTML file with every text escaped.
Plan 08.1-26 replaces it with the full page (translations, controls, local progress, decisions export)."""

import html
from collections.abc import Mapping
from pathlib import Path

from rag_sidecar.contracts.golden_review import JudgeRecord, ReviewPacket, ReviewQueue

from rag_eval.golden_io import write_private_atomic

PAGE_NAME = "owner-queue.html"

_HEAD = (
    "<!doctype html><html><head><meta charset=\"utf-8\">"
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\">"
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
    "<title>Review queue</title>"
    "<style>body{font-family:system-ui,sans-serif;max-width:48rem;margin:0 auto;padding:1rem;line-height:1.5}"
    "section{border-top:1px solid #8888;padding:1rem 0}mark{background:#fd6}code{word-break:break-all}</style>"
    "</head><body>"
)


def _e(text: str | None) -> str:
    return html.escape(text or "", quote=True)


def _passage(passage) -> str:
    body = _e(passage.text)
    if passage.quote:
        quote = _e(passage.quote)
        body = body.replace(quote, f"<mark>{quote}</mark>", 1) if quote in body else body
    return f"<li><b>{_e(passage.label)}</b> <code>{_e(passage.document)}</code><br>{body}</li>"


def render_page(
    queue: ReviewQueue, packets: Mapping[str, ReviewPacket], records: Mapping[str, Mapping[str, JudgeRecord | None]]
) -> str:
    parts = [_HEAD, f"<h1>Review queue</h1><p>Queue <code>{_e(queue.queue_sha256[:8])}</code>, {len(queue.entries)} items.</p>"]
    for number, entry in enumerate(queue.entries, start=1):
        packet = packets[entry.item_id]
        parts.append(f"<section><h2>{number}. <code>{_e(entry.item_id)}</code></h2>")
        parts.append(f"<p><b>Question</b><br>{_e(packet.question)}</p>")
        if packet.expected_answer is not None:
            parts.append(f"<p><b>Expected answer</b><br>{_e(packet.expected_answer)}</p>")
        if packet.evidence:
            parts.append("<p><b>Evidence</b></p><ul>" + "".join(_passage(p) for p in packet.evidence) + "</ul>")
        if packet.candidates:
            parts.append("<p><b>Candidates</b></p><ul>" + "".join(_passage(p) for p in packet.candidates) + "</ul>")
        parts.append("<p><b>Judges</b></p><ul>")
        for key, record in records.get(entry.item_id, {}).items():
            if record is None or record.verdict is None:
                parts.append(f"<li>{_e(key)}: {_e(record.error if record is not None else 'missing')}</li>")
                continue
            verdict = record.verdict
            reasons = "".join(
                f"<li>{_e(name)}: {_e(getattr(verdict, name).value)} - {_e(getattr(verdict, name).reason)}</li>"
                for name in ("evidence_supports", "evidence_complete", "no_candidate_answers", "natural_question")
            )
            fixes = "".join(
                f"<li>fix {index}: {_e(c.kind)} {_e(c.candidate)} {_e(c.quote or c.text)}</li>"
                for index, c in enumerate(verdict.proposed_corrections)
            )
            parts.append(f"<li>{_e(key)}: {_e(verdict.overall)}<ul>{reasons}{fixes}</ul></li>")
        parts.append("</ul></section>")
    parts.append("</body></html>\n")
    return "".join(parts)


def write_page(path: Path, page: str) -> None:
    write_private_atomic(Path(path), page.encode("utf-8"))
