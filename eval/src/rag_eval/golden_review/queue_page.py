"""The owner's review page: one self-contained HTML file written by `queue` next to `queue.json`.

The page holds its data inline and makes no network request: one meta Content-Security-Policy allows nothing but the
page's own script and style, by their SHA-256 (no network source, no other origin, no form action). Every item text is
escaped. Each item shows the original question, expected answer and evidence passages (the quote marked), their machine
translations side by side, each judge's criteria and reasons, the candidates a judge named, and the proposed corrections
as choices. Everything the judges wrote (verdicts, criteria, reasons, named candidates, corrections and their buttons) is
hidden on every item until the owner's first choice on that item, so no item, an audit item included, can be recognised
by its verdicts before the owner has judged it; a choice restored from local storage shows them. Every control is a button (accept, drop, skip, one button per correction, previous, next, export, copy);
there is no form field and nothing editable. Progress is kept in the browser's local storage under the queue hash. The
export downloads `decisions-<first eight characters of the queue hash>.json` (ids, choices and times only), the same
text the copy button puts on the clipboard; `decide` validates it against the queue. The export function is pure and
sits between the marker comments `export:begin` and `export:end` so a test can run it without a browser.

A generated evaluation file, not a product screen; it follows the web interface guidelines for labels, focus, contrast
and tap size: a single column that widens on a large screen, light and dark by the device setting, system fonts.
"""

import base64
import hashlib
import html
import unicodedata
from collections.abc import Mapping, Sequence
from pathlib import Path

from rag_sidecar.contracts.golden_review import (
    JudgeRecord,
    PacketPassage,
    ReviewPacket,
    ReviewQueue,
)

from rag_eval.golden_io import write_private_atomic

PAGE_NAME = "owner-queue.html"
PAGE_LANGUAGE = "en"  # the page's own labels and buttons; item texts and translations carry their own lang attribute
VEIL_NOTE = "The judges' verdicts, reasons and corrections appear after your first choice on this item."
CRITERIA = ("evidence_supports", "evidence_complete", "no_candidate_answers", "natural_question")
Translations = Mapping[str, Mapping[str, Mapping[str, str]]]

STYLE = """
:root{color-scheme:light dark;--bg:#ffffff;--fg:#1a1a1a;--muted:#555555;--line:#c8c8c8;--card:#f4f4f4;--accent:#0b57d0;--on-accent:#ffffff;--mark:#ffe08a;--mark-fg:#1a1a1a}
@media (prefers-color-scheme:dark){:root{--bg:#121212;--fg:#ececec;--muted:#b4b4b4;--line:#3c3c3c;--card:#1e1e1e;--accent:#8ab4f8;--on-accent:#0b0b0b;--mark:#6b5300;--mark-fg:#ffffff}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:1rem;line-height:1.5}
main{max-width:48rem;margin:0 auto;padding:1rem}
h1{font-size:1.25rem;margin:0 0 .5rem}
h2{font-size:1.1rem;margin:1rem 0 .5rem}
h3{font-size:1rem;margin:1rem 0 .25rem}
p,li,dd,dt,div{overflow-wrap:anywhere;word-break:normal}
code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.9em;overflow-wrap:anywhere}
mark{background:var(--mark);color:var(--mark-fg);padding:0 .1em}
.muted{color:var(--muted)}
.item{border-top:1px solid var(--line);padding:.5rem 0 1rem}
.pair{display:grid;grid-template-columns:1fr;gap:.5rem;margin:.25rem 0 .75rem}
.text{background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.5rem .75rem;min-width:0}
.text .label{display:block;font-size:.8rem;color:var(--muted)}
ul{padding-left:1.25rem;margin:.25rem 0}
.controls{display:flex;flex-wrap:wrap;gap:.5rem;margin:.75rem 0}
button{font:inherit;min-height:44px;min-width:44px;padding:.5rem .9rem;border-radius:.5rem;border:2px solid var(--accent);background:var(--bg);color:var(--fg);cursor:pointer;touch-action:manipulation;max-width:100%;text-align:left;overflow-wrap:anywhere}
button[aria-pressed="true"]{background:var(--accent);color:var(--on-accent)}
button:focus-visible{outline:3px solid var(--fg);outline-offset:2px}
.bar{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);padding:.5rem 0;z-index:1}
.status{margin:.25rem 0}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.5rem}
.js .item[hidden]{display:none}
[data-reveal][hidden],[data-veil][hidden]{display:none}
@media (min-width:64rem){main{max-width:76rem}.pair{grid-template-columns:repeat(auto-fit,minmax(18rem,1fr))}}
""".strip()

SCRIPT = """
/* export:begin */
function exportDecisions(queueSha, order, state) {
  const decisions = [];
  for (const itemId of order) {
    const entry = state[itemId];
    if (!entry || !["accept", "drop", "skip", "fix"].includes(entry.choice)) continue;
    const decision = { item_id: itemId, choice: entry.choice };
    if (entry.choice === "fix") {
      if (!entry.fix) continue;
      decision.fix = { judge: String(entry.fix.judge), index: Number(entry.fix.index) };
    }
    if (typeof entry.decided_at === "string") decision.decided_at = entry.decided_at;
    decisions.push(decision);
  }
  return JSON.stringify({ schema_version: 1, queue_sha256: queueSha, decisions: decisions }, null, 2);
}
/* export:end */
(function () {
  const root = document.documentElement;
  root.classList.add("js");
  const queueSha = root.getAttribute("data-queue");
  const storeKey = "golden-review:" + queueSha;
  const items = Array.from(document.querySelectorAll(".item"));
  const order = items.map(function (el) { return el.getAttribute("data-item"); });
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storeKey) || "{}") || {}; } catch (e) { saved = {}; }
  const state = saved.state || {};
  let current = Math.min(Math.max(Number(saved.current) || 0, 0), Math.max(items.length - 1, 0));
  const status = document.getElementById("status");
  const output = document.getElementById("export-text");
  function persist() {
    try { localStorage.setItem(storeKey, JSON.stringify({ state: state, current: current })); } catch (e) {}
  }
  function decidedCount() {
    return order.filter(function (id) { return state[id] && state[id].choice !== "skip"; }).length;
  }
  function render() {
    items.forEach(function (el, index) {
      el.hidden = index !== current;
      const entry = state[el.getAttribute("data-item")];
      const revealed = !!entry && ["accept", "drop", "skip", "fix"].includes(entry.choice);
      el.querySelectorAll("[data-reveal]").forEach(function (node) { node.hidden = !revealed; });
      el.querySelectorAll("[data-veil]").forEach(function (node) { node.hidden = revealed; });
      el.querySelectorAll("button[data-choice]").forEach(function (button) {
        let pressed = !!entry && entry.choice === button.getAttribute("data-choice");
        if (pressed && entry.choice === "fix") {
          pressed = !!entry.fix && entry.fix.judge === button.getAttribute("data-judge") && String(entry.fix.index) === button.getAttribute("data-index");
        }
        button.setAttribute("aria-pressed", pressed ? "true" : "false");
      });
    });
    status.textContent = "Item " + (items.length ? current + 1 : 0) + " of " + items.length + ". Decided " + decidedCount() + " of " + items.length + ".";
  }
  function choose(button) {
    const section = button.closest(".item");
    const itemId = section.getAttribute("data-item");
    const choice = button.getAttribute("data-choice");
    const entry = { choice: choice, fix: null, decided_at: new Date().toISOString() };
    if (choice === "fix") entry.fix = { judge: button.getAttribute("data-judge"), index: Number(button.getAttribute("data-index")) };
    state[itemId] = entry;
    persist();
    render();
  }
  function move(step) {
    current = Math.min(Math.max(current + step, 0), Math.max(items.length - 1, 0));
    persist();
    render();
    if (items[current]) items[current].querySelector("h2").focus();
  }
  function exported() { return exportDecisions(queueSha, order, state); }
  document.addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button) return;
    const action = button.getAttribute("data-action");
    if (button.hasAttribute("data-choice")) choose(button);
    else if (action === "previous") move(-1);
    else if (action === "next") move(1);
    else if (action === "export") {
      const blob = new Blob([exported()], { type: "application/json" });
      const link = document.createElement("a");
      link.download = "decisions-" + queueSha.slice(0, 8) + ".json";
      link.href = URL.createObjectURL(blob);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
    } else if (action === "copy") {
      const text = exported();
      output.textContent = text;
      output.hidden = false;
      if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});
    }
  });
  render();
})();
""".strip()


def _e(text: str | None) -> str:
    return html.escape(text or "", quote=True)


def _csp_hash(text: str) -> str:
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode("utf-8")).digest()).decode("ascii") + "'"


def content_security_policy() -> str:
    return (
        "default-src 'none'; "
        f"script-src {_csp_hash(SCRIPT)}; "
        f"style-src {_csp_hash(STYLE)}; "
        "img-src 'none'; connect-src 'none'; font-src 'none'; media-src 'none'; "
        "frame-src 'none'; worker-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'"
    )


def _folded(text: str) -> tuple[str, list[tuple[int, int]]]:
    """`text` folded as `rag_eval.matching.normalize_text` folds it (NFKC, casefold, no whitespace, no punctuation),
    one base character and its combining marks at a time, with the raw slice each folded character came from."""
    chars: list[str] = []
    owners: list[tuple[int, int]] = []
    start = 0
    while start < len(text):
        end = start + 1
        while end < len(text) and unicodedata.category(text[end]).startswith("M"):
            end += 1
        for char in unicodedata.normalize("NFKC", text[start:end]).casefold():
            if not char.isspace() and not unicodedata.category(char).startswith("P"):
                chars.append(char)
                owners.append((start, end))
        start = end
    return "".join(chars), owners


def _quote_span(text: str, quote: str) -> tuple[int, int] | None:
    """Where the quote sits in the raw text: verbatim first, else as the matcher finds it after normalisation."""
    position = text.find(quote)
    if position >= 0:
        return position, position + len(quote)
    folded, owners = _folded(text)
    needle = _folded(quote)[0]
    found = folded.find(needle) if needle else -1
    if found < 0:
        return None
    return owners[found][0], owners[found + len(needle) - 1][1]


def _marked(text: str, quote: str | None) -> str:
    """The text escaped, with the quote marked; the match is found on the raw text and the three slices are escaped
    separately, so a mark never lands inside an HTML entity."""
    span = _quote_span(text, quote) if quote else None
    if span is None:
        return _e(text)
    start, end = span
    return f"{_e(text[:start])}<mark>{_e(text[start:end])}</mark>{_e(text[end:])}"


def _texts(label: str, original_html: str, segment: str, item_id: str, translations: Translations, language: str | None) -> str:
    """The original beside each translation of one segment; `language` None for the judges' reasons (written in the
    prompt's language), which carry no language attribute."""
    if language is None:
        cells = [f'<div class="text"><span class="label">{_e(label)}</span>{original_html}</div>']
    else:
        cells = [f'<div class="text" lang="{_e(language)}"><span class="label">{_e(label)} ({_e(language)})</span>{original_html}</div>']
    for target, by_item in translations.items():
        text = by_item.get(item_id, {}).get(segment)
        if text is not None:
            cells.append(f'<div class="text" lang="{_e(target)}"><span class="label">{_e(label)} ({_e(target)})</span>{_e(text)}</div>')
    return '<div class="pair">' + "".join(cells) + "</div>"


def _passage(passage: PacketPassage, item_id: str, translations: Translations, language: str) -> str:
    head = f"<h3>{_e(passage.label)} <code>{_e(passage.document)}</code></h3>"
    out = head + _texts("passage", _marked(passage.text, passage.quote), passage.label, item_id, translations, language)
    if passage.quote:
        out += _texts("quote", _e(passage.quote), f"{passage.label}.quote", item_id, translations, language)
    return out


def _choice_button(choice: str, label: str, *, reveal: bool = False, **data: str) -> str:
    extra = "".join(f' data-{name}="{_e(value)}"' for name, value in data.items())
    if reveal:
        extra += " data-reveal hidden"
    return f'<button type="button" data-action="{_e(choice)}" data-choice="{_e(choice)}"{extra} aria-pressed="false">{_e(label)}</button>'


def _judges(packet: ReviewPacket, records: Mapping[str, JudgeRecord | None], translations: Translations) -> tuple[str, list[str]]:
    parts = ["<h3>Judges</h3>"]
    fixes: list[str] = []
    named: list[str] = []
    for key, record in records.items():
        if record is None or record.verdict is None:
            parts.append(f"<p><b>{_e(key)}</b>: {_e(record.error if record is not None else 'missing')}</p>")
            continue
        verdict = record.verdict
        parts.append(f"<p><b>{_e(key)}</b>: {_e(verdict.overall)}</p><ul>")
        for name in CRITERIA:
            criterion = getattr(verdict, name)
            reason = _texts("reason", _e(criterion.reason), f"{key}.{name}", packet.item_id, translations, None)
            parts.append(f"<li>{_e(name)}: {_e(criterion.value)}{reason}</li>")
        parts.append("</ul>")
        for label in [*verdict.also_answers, *verdict.conflicts]:
            if label not in named:
                named.append(label)
        for index, correction in enumerate(verdict.proposed_corrections):
            text = correction.text or correction.quote or ""
            target = correction.candidate or ""
            if correction.replaces:
                target += f" replaces {correction.replaces}"
            parts.append(f"<p>Correction {_e(key)} {index + 1}: {_e(correction.kind)} {_e(target)}</p>")
            parts.append(_texts("correction", _e(text), f"{key}.fix{index}", packet.item_id, translations, packet.language))
            fixes.append(
                _choice_button("fix", f"Fix with {key} correction {index + 1} ({correction.kind})", reveal=True, judge=key, index=str(index))
            )
    candidates = {passage.label: passage for passage in packet.candidates}
    shown = [candidates[label] for label in named if label in candidates]
    if shown:
        parts.append("<h3>Candidates a judge named</h3>")
        for passage in shown:
            parts.append(f"<p><b>{_e(passage.label)}</b> <code>{_e(passage.document)}</code></p><div class=\"text\">{_e(passage.text)}</div>")
    return "".join(parts), fixes


def _item(
    number: int, total: int, packet: ReviewPacket, records: Mapping[str, JudgeRecord | None], translations: Translations
) -> str:
    item_id = packet.item_id
    language = packet.language
    parts = [f'<section class="item" data-item="{_e(item_id)}" aria-labelledby="h-{number}">']
    parts.append(f'<h2 id="h-{number}" tabindex="-1">Item {number} of {total} <code>{_e(item_id)}</code></h2>')
    parts.append(f"<p class=\"muted\">{_e(packet.kind)}</p>")
    parts.append(_texts("question", _e(packet.question), "question", item_id, translations, language))
    if packet.expected_answer is not None:
        parts.append(_texts("expected answer", _e(packet.expected_answer), "expected_answer", item_id, translations, language))
    if packet.evidence:
        parts.append("<h3>Evidence</h3>")
        parts.extend(_passage(passage, item_id, translations, language) for passage in packet.evidence)
    judges, fixes = _judges(packet, records, translations)
    parts.append(f'<p class="muted" data-veil>{_e(VEIL_NOTE)}</p>')
    parts.append(f'<div class="judges" data-reveal hidden>{judges}</div>')
    parts.append('<div class="controls" role="group" aria-label="Decision">')
    parts.append(_choice_button("accept", "Accept"))
    parts.append(_choice_button("drop", "Drop"))
    parts.append(_choice_button("skip", "Skip"))
    parts.extend(fixes)
    parts.append("</div></section>")
    return "".join(parts)


def render_page(
    queue: ReviewQueue,
    packets: Mapping[str, ReviewPacket],
    records: Mapping[str, Mapping[str, JudgeRecord | None]],
    translations: Translations | None = None,
) -> str:
    """translations: {target language: {item id: {segment id: text}}}."""
    translations = translations or {}
    sha = queue.queue_sha256
    entries: Sequence = [entry for entry in queue.entries if entry.item_id in packets]
    head = (
        "<!doctype html>"
        f'<html lang="{PAGE_LANGUAGE}" data-queue="{_e(sha)}"><head><meta charset="utf-8">'
        f'<meta http-equiv="Content-Security-Policy" content="{_e(content_security_policy())}">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        '<meta name="referrer" content="no-referrer">'
        f"<title>Review queue {_e(sha[:8])}</title><style>{STYLE}</style></head><body><main>"
    )
    bar = (
        '<div class="bar"><h1>Review queue</h1>'
        f'<p class="muted">Queue <code>{_e(sha)}</code>, {len(entries)} items. '
        f'Export file: <code>decisions-{_e(sha[:8])}.json</code></p>'
        '<p id="status" class="status" role="status" aria-live="polite"></p>'
        '<div class="controls" role="group" aria-label="Navigation">'
        '<button type="button" data-action="previous">Previous item</button>'
        '<button type="button" data-action="next">Next item</button>'
        '<button type="button" data-action="export">Export decisions</button>'
        '<button type="button" data-action="copy">Copy decisions</button>'
        '</div><pre id="export-text" hidden></pre></div>'
    )
    body = [
        _item(number, len(entries), packets[entry.item_id], records.get(entry.item_id, {}), translations)
        for number, entry in enumerate(entries, start=1)
    ]
    return head + bar + "".join(body) + f"</main><script>{SCRIPT}</script></body></html>\n"


def write_page(path: Path, page: str) -> None:
    write_private_atomic(Path(path), page.encode("utf-8"))


def translations_for_page(latest: Mapping[str, Mapping[str, object]]) -> dict[str, dict[str, dict[str, str]]]:
    """{language: {item id: record}} as {language: {item id: {segment id: text}}}."""
    out: dict[str, dict[str, dict[str, str]]] = {}
    for language, by_item in latest.items():
        out[language] = {
            item_id: {segment.id: segment.text for segment in (getattr(record, "segments", None) or [])}
            for item_id, record in by_item.items()
        }
    return out


__all__ = ["PAGE_NAME", "content_security_policy", "render_page", "translations_for_page", "write_page"]
