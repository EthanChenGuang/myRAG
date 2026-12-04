"""The owner's review page (plan 08.1-26 task 3): structure, escaping, controls and the decisions export.

The page is generated from the fixture run, parsed with the standard library's HTML parser, and its pure export
function (between two marker comments) is run under node to produce a decisions file that `decide` accepts.
"""

import json
import re
import shutil
import subprocess
from html.parser import HTMLParser
from pathlib import Path

import pytest
from rag_sidecar.contracts.golden_review import (
    OwnerDecisionFile,
    ReviewPacket,
    ReviewQueue,
)
from rag_sidecar.contracts.languages import LANGUAGE_CODES

from rag_eval.golden_review import cli, pipeline, queue_page, translate
from rag_eval.golden_review import fixture as review_fixture
from rag_eval.golden_review.config import load_config
from rag_eval.golden_review.store import append_jsonl
from rag_eval.paths import REPO_ROOT

FIXTURE_DIR = REPO_ROOT / "eval" / "tests" / "fixtures" / "golden_review"
FORM_TAGS = {"input", "textarea", "select", "form", "option", "datalist", "iframe", "object", "embed", "img", "link"}


class Collector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags: list[tuple[str, dict[str, str | None]]] = []
        self.buttons: list[dict] = []
        self._button: dict | None = None
        self.scripts: list[str] = []
        self._in_script = False

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        self.tags.append((tag, attributes))
        if tag == "button":
            self._button = {"attrs": attributes, "text": ""}
        if tag == "script":
            self._in_script = True

    def handle_endtag(self, tag):
        if tag == "button" and self._button is not None:
            self.buttons.append(self._button)
            self._button = None
        if tag == "script":
            self._in_script = False

    def handle_data(self, data):
        if self._button is not None:
            self._button["text"] += data
        if self._in_script:
            self.scripts.append(data)


def _targets() -> list[str]:
    source = review_fixture.fixture_language()
    return [code for code in LANGUAGE_CODES if code != source][:2]


def _config(tmp_path: Path) -> Path:
    config = json.loads((FIXTURE_DIR / "config.json").read_text(encoding="utf-8"))
    config["translator"]["target_languages"] = _targets()
    path = tmp_path / "config.json"
    path.write_text(json.dumps(config), encoding="utf-8")
    return path


@pytest.fixture
def run(private_runs_root, tmp_path):
    run_dir = private_runs_root / "review" / "page"
    assert review_fixture.run_fixture(run_dir).exit_code == 0
    config = _config(tmp_path)
    sources = {item_id: translate.source_sha256(segments) for item_id, segments in translate._queue_work(run_dir, load_config(config))}
    queue = ReviewQueue.model_validate_json((run_dir / "queue.json").read_bytes())
    for language in _targets():
        for entry in queue.entries:
            record = translate.TranslationRecord(
                item_id=entry.item_id,
                language=language,
                source_sha256=sources[entry.item_id],
                attempt=1,
                segments=[translate.Segment(id="question", text=f"TRANSLATED-{language}-{entry.item_id}")],
                cost_usd=0.0,
            )
            append_jsonl(translate.translation_path(run_dir, language), record)
    assert cli.main(["queue", "--run", str(run_dir), "--config", str(config)]) == 0
    return run_dir, config


def _page(run_dir: Path) -> str:
    return (run_dir / "owner-queue.html").read_text(encoding="utf-8")


def _parsed(page: str) -> Collector:
    collector = Collector()
    collector.feed(page)
    return collector


def test_queue_writes_the_page_and_the_queue_with_its_hash(run):
    run_dir, _ = run
    queue = ReviewQueue.model_validate_json((run_dir / "queue.json").read_bytes())
    page = _page(run_dir)
    assert queue.queue_sha256 in page


def test_one_csp_that_allows_no_network_source_and_no_reference_to_another_origin(run):
    run_dir, _ = run
    parsed = _parsed(_page(run_dir))
    metas = [attrs for tag, attrs in parsed.tags if tag == "meta" and (attrs.get("http-equiv") or "").lower() == "content-security-policy"]
    assert len(metas) == 1
    policy = metas[0]["content"]
    assert "default-src 'none'" in policy
    assert "connect-src 'none'" in policy
    assert "http" not in policy and "*" not in policy and "unsafe-inline" not in policy
    for tag, attrs in parsed.tags:
        for name in ("src", "href", "action", "srcset", "poster"):
            assert name not in attrs, (tag, name)


def test_the_page_has_no_form_field_and_nothing_editable(run):
    run_dir, _ = run
    page = _page(run_dir)
    parsed = _parsed(page)
    assert not {tag for tag, _ in parsed.tags} & FORM_TAGS
    assert all("contenteditable" not in attrs for _, attrs in parsed.tags)
    assert not re.search(r"<(input|textarea|select)\b", page, re.IGNORECASE)


def test_every_control_is_a_labelled_button(run):
    run_dir, _ = run
    parsed = _parsed(_page(run_dir))
    labels = [button["text"].strip() or (button["attrs"].get("aria-label") or "") for button in parsed.buttons]
    assert all(labels)
    actions = {button["attrs"].get("data-action") for button in parsed.buttons}
    assert {"accept", "drop", "skip", "fix", "previous", "next", "export", "copy"} <= actions
    assert all(button["attrs"].get("type") == "button" for button in parsed.buttons)
    fixes = [button for button in parsed.buttons if button["attrs"].get("data-action") == "fix"]
    assert fixes and all(button["attrs"].get("data-judge") and button["attrs"].get("data-index") for button in fixes)


def test_each_item_shows_original_translations_judges_candidates_and_corrections(run):
    run_dir, _ = run
    page = _page(run_dir)
    queue = ReviewQueue.model_validate_json((run_dir / "queue.json").read_bytes())
    packets = {packet.item_id: packet for packet in pipeline.load_packets(run_dir)}
    for entry in queue.entries:
        packet = packets[entry.item_id]
        assert queue_page._e(packet.question) in page
        for language in _targets():
            assert f"TRANSLATED-{language}-{entry.item_id}" in page
    assert "J-A" in page and "J-G" in page
    assert "evidence_supports" in page
    assert "<mark>" in page


def test_every_text_is_escaped(run):
    run_dir, _ = run
    queue = ReviewQueue.model_validate_json((run_dir / "queue.json").read_bytes())
    packets = {packet.item_id: packet for packet in pipeline.load_packets(run_dir)}
    first = queue.entries[0].item_id
    hostile = "<script>alert(1)</script><img src=x onerror=alert(2)>"
    packets[first] = ReviewPacket.model_construct(**{**dict(packets[first]), "question": hostile})
    page = queue_page.render_page(queue, packets, {}, {})
    assert hostile not in page
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in page
    assert len(_parsed(page).scripts) == 1


def test_phone_width_tap_size_focus_and_colour_scheme_rules_are_present(run):
    run_dir, _ = run
    page = _page(run_dir)
    assert 'name="viewport" content="width=device-width, initial-scale=1"' in page
    assert "min-height:44px" in page.replace(" ", "")
    assert ":focus-visible" in page
    assert "overflow-wrap:anywhere" in page.replace(" ", "")
    assert "prefers-color-scheme:dark" in page.replace(" ", "")
    assert "localStorage" in page


def _export_function(page: str) -> str:
    match = re.search(r"/\* export:begin \*/(.*?)/\* export:end \*/", page, re.DOTALL)
    assert match, "the export function is not between its marker comments"
    body = match.group(1)
    for forbidden in ("document", "window", "localStorage", "navigator"):
        assert forbidden not in body
    return body


@pytest.mark.skipif(shutil.which("node") is None, reason="node is needed to run the page's export function")
def test_the_exported_decisions_validate_and_decide_accepts_them(run):
    run_dir, config = run
    page = _page(run_dir)
    queue = ReviewQueue.model_validate_json((run_dir / "queue.json").read_bytes())
    choices = json.loads((FIXTURE_DIR / "decisions.json").read_text(encoding="utf-8"))
    state = {}
    for item_id, choice in choices.items():
        fix = {"judge": choice["judge"], "index": choice["index"]} if choice["choice"] == "fix" else None
        state[item_id] = {"choice": choice["choice"], "fix": fix, "decided_at": "2026-12-03T10:00:00.000Z"}
    order = [entry.item_id for entry in queue.entries]
    script = (
        _export_function(page)
        + f"\nprocess.stdout.write(exportDecisions({json.dumps(queue.queue_sha256)}, {json.dumps(order)}, {json.dumps(state)}));"
    )
    done = subprocess.run(["node", "--input-type=module", "-e", script], capture_output=True, text=True, timeout=60, check=True)
    exported = OwnerDecisionFile.model_validate_json(done.stdout)
    assert exported.queue_sha256 == queue.queue_sha256
    assert [d.item_id for d in exported.decisions] == [item for item in order if item in state]
    assert set(json.loads(done.stdout)) == {"schema_version", "queue_sha256", "decisions"}
    for decision in json.loads(done.stdout)["decisions"]:
        assert set(decision) <= {"item_id", "choice", "fix", "decided_at"}
    path = run_dir / f"decisions-{queue.queue_sha256[:8]}.json"
    path.write_text(done.stdout, encoding="utf-8")
    argv = ["decide", "--run", str(run_dir), "--config", str(config), "--golden", str(run_dir / "source.jsonl"), "--decisions", str(path)]
    assert cli.main(argv) == 0


def test_the_download_name_carries_the_first_eight_characters_of_the_queue_hash(run):
    run_dir, _ = run
    queue = ReviewQueue.model_validate_json((run_dir / "queue.json").read_bytes())
    assert f"decisions-{queue.queue_sha256[:8]}.json" in _page(run_dir)


# --- WR-09: the page shows only translations of the source text it shows -------------------------------------------


def test_a_translation_of_another_source_text_is_not_shown(private_runs_root, tmp_path):
    run_dir = private_runs_root / "review" / "page-stale"
    assert review_fixture.run_fixture(run_dir).exit_code == 0
    config = _config(tmp_path)
    sources = dict(translate._queue_work(run_dir, load_config(config)))
    language = _targets()[0]
    first, second = list(sources)[:2]

    def record(item_id: str, sha: str, attempt: int, text: str) -> translate.TranslationRecord:
        segments = [translate.Segment(id="question", text=text)]
        return translate.TranslationRecord(item_id=item_id, language=language, source_sha256=sha, attempt=attempt, segments=segments, cost_usd=0.0)

    path = translate.translation_path(run_dir, language)
    append_jsonl(path, record(first, translate.source_sha256(sources[first]), 1, "CURRENT-TEXT-FIRST"))
    append_jsonl(path, record(first, "e" * 64, 2, "STALE-TEXT-FIRST"))
    append_jsonl(path, record(second, "e" * 64, 3, "STALE-TEXT-SECOND"))
    assert cli.main(["queue", "--run", str(run_dir), "--config", str(config)]) == 0
    page = _page(run_dir)
    assert "CURRENT-TEXT-FIRST" in page
    assert "STALE-TEXT-FIRST" not in page and "STALE-TEXT-SECOND" not in page


# --- IN-06: the quote is marked on the raw text, also when it matches only after normalisation ---------------------


def test_the_mark_never_lands_inside_an_html_entity():
    marked = queue_page._marked('A "fine" quote & more', "quot")
    assert "&<mark>" not in marked and "<mark>amp" not in marked
    assert marked == 'A &quot;fine&quot; <mark>quot</mark>e &amp; more'


def test_a_quote_that_matches_only_after_normalisation_is_marked():
    text = 'The Brass  lantern,\nholds "three" wicks.'
    marked = queue_page._marked(text, "brass lantern holds three")
    assert marked == 'The <mark>Brass  lantern,\nholds &quot;three</mark>&quot; wicks.'
    assert queue_page._marked("nothing here", "absent words") == "nothing here"


# --- IN-10: the page names the language of its own interface text ---------------------------------------------------


def test_the_html_element_names_the_interface_language(run):
    run_dir, _ = run
    page = _page(run_dir)
    assert re.search(r'<html lang="[a-z]{2,3}" data-queue="[0-9a-f]{64}">', page)


# --- IN-08: the judges' output stays hidden on every item until the owner's first choice on it ----------------------

VOID_TAGS = {"meta", "br", "hr", "img", "input", "link", "wbr"}
JUDGE_KEYS = ("J-A", "J-B", "J-G")


class Visibility(HTMLParser):
    """Per item: the text a reader sees before any script runs, the text inside a hidden reveal region, the choice
    buttons, and how many reveal and veil elements the item holds."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack: list[tuple[str, bool]] = []
        self.items: list[dict] = []

    def _hidden(self) -> bool:
        return bool(self.stack) and self.stack[-1][1]

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "section" and "data-item" in attributes:
            self.items.append({"id": attributes["data-item"], "visible": "", "veiled": "", "buttons": [], "reveal": 0, "veil": 0})
        item = self.items[-1] if self.items else None
        hidden = self._hidden() or ("data-reveal" in attributes and "hidden" in attributes)
        if item is not None and "data-reveal" in attributes:
            assert "hidden" in attributes, ("a reveal element is not hidden in the markup", tag, attributes)
            item["reveal"] += 1
        if item is not None and "data-veil" in attributes:
            assert "hidden" not in attributes
            item["veil"] += 1
        if item is not None and tag == "button" and "data-choice" in attributes:
            item["buttons"].append(attributes)
        if tag not in VOID_TAGS:
            self.stack.append((tag, hidden))

    def handle_endtag(self, tag):
        while self.stack:
            if self.stack.pop()[0] == tag:
                break

    def handle_data(self, data):
        if not self.items or not self.stack or self.stack[-1][0] in ("script", "style"):
            return
        self.items[-1]["veiled" if self._hidden() else "visible"] += data


def _visibility(page: str) -> list[dict]:
    parser = Visibility()
    parser.feed(page)
    return parser.items


def test_no_judge_output_is_visible_on_any_item_before_a_choice_audit_items_included(run):
    run_dir, _ = run
    queue = ReviewQueue.model_validate_json((run_dir / "queue.json").read_bytes())
    items = _visibility(_page(run_dir))
    assert [item["id"] for item in items] == [entry.item_id for entry in queue.entries]
    assert any(entry.audit is not None for entry in queue.entries), "the fixture queue holds no audit item"
    for item in items:
        for word in (*JUDGE_KEYS, "Judges", "Correction", "Candidates a judge named", *queue_page.CRITERIA):
            assert word not in item["visible"], (item["id"], word)
        for verdict in ("accept", "reject"):
            assert not re.search(rf":\s*{verdict}\b", item["visible"]), (item["id"], verdict)
        assert "Judges" in item["veiled"] and any(key in item["veiled"] for key in JUDGE_KEYS)
        assert "evidence_supports" in item["veiled"] or "no_candidate_answers" in item["veiled"]
        assert item["veil"] == 1 and "after your first choice" in item["visible"]
        shown = [button for button in item["buttons"] if "hidden" not in button]
        assert sorted(button["data-choice"] for button in shown) == ["accept", "drop", "skip"]
        assert all("data-reveal" in button for button in item["buttons"] if button["data-choice"] == "fix")
    fixes = [button for item in items for button in item["buttons"] if button["data-choice"] == "fix"]
    assert fixes, "the fixture offers no correction"


def test_the_csp_pins_the_hashes_of_the_page_script_and_style_as_written(run):
    run_dir, _ = run
    page = _page(run_dir)
    script = re.search(r"<script>(.*)</script>", page, re.DOTALL).group(1)
    style = re.search(r"<style>(.*)</style>", page, re.DOTALL).group(1)
    policy = queue_page.content_security_policy()
    assert f"script-src {queue_page._csp_hash(script)};" in policy
    assert f"style-src {queue_page._csp_hash(style)};" in policy
    assert queue_page._e(policy) in page
    assert "[data-reveal]" in script and "[data-reveal][hidden]" in style


DOM_HARNESS = r"""
const spec = JSON.parse(process.argv[1]);
const store = Object.assign({}, spec.store);
const handlers = [];
function element(attrs, extra) {
  return Object.assign({
    attrs: Object.assign({}, attrs),
    hidden: Object.prototype.hasOwnProperty.call(attrs, "hidden"),
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; },
    setAttribute(name, value) { this.attrs[name] = String(value); },
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); },
  }, extra || {});
}
const items = spec.items.map(function (item) {
  const section = element({ "data-item": item.id }, { hidden: false });
  const judges = element({ "data-reveal": "", hidden: "" });
  const veil = element({ "data-veil": "" });
  const buttons = item.buttons.map(function (attrs) {
    const button = element(attrs);
    button.closest = function (selector) { return selector === ".item" ? section : button; };
    return button;
  });
  const reveals = [judges].concat(buttons.filter(function (button) { return button.hasAttribute("data-reveal"); }));
  section.querySelectorAll = function (selector) {
    if (selector === "[data-reveal]") return reveals;
    if (selector === "[data-veil]") return [veil];
    if (selector === "button[data-choice]") return buttons;
    throw new Error("unexpected selector " + selector);
  };
  section.querySelector = function () { return { focus: function () {} }; };
  section.buttons = buttons;
  section.reveals = reveals;
  section.veil = veil;
  return section;
});
globalThis.localStorage = {
  getItem: function (key) { return key in store ? store[key] : null; },
  setItem: function (key, value) { store[key] = value; },
};
globalThis.navigator = {};
globalThis.document = {
  documentElement: { classList: { add: function () {} }, getAttribute: function () { return spec.queue; } },
  querySelectorAll: function () { return items; },
  getElementById: function () { return { textContent: "", hidden: true }; },
  addEventListener: function (type, handler) { handlers.push(handler); },
};
function snapshot() {
  return items.map(function (section) {
    return {
      revealed: section.reveals.every(function (node) { return node.hidden === false; }),
      veiled: section.reveals.every(function (node) { return node.hidden === true; }),
      veil_shown: section.veil.hidden === false,
    };
  });
}
new Function(spec.script)();
const out = { before: snapshot(), after: [] };
for (const click of spec.clicks) {
  const button = items[click[0]].buttons.find(function (b) { return b.getAttribute("data-choice") === click[1]; });
  handlers.forEach(function (handler) { handler({ target: button }); });
  out.after.push(snapshot());
}
process.stdout.write(JSON.stringify(out));
"""


def _run_page_script(page: str, clicks: list[tuple[int, str]], store: dict[str, str] | None = None) -> dict:
    script = re.search(r"<script>(.*)</script>", page, re.DOTALL).group(1)
    queue = re.search(r'data-queue="([0-9a-f]{64})"', page).group(1)
    items = [{"id": item["id"], "buttons": item["buttons"]} for item in _visibility(page)]
    spec = {"script": script, "queue": queue, "items": items, "clicks": clicks, "store": store or {}}
    done = subprocess.run(["node", "-e", DOM_HARNESS, json.dumps(spec)], capture_output=True, text=True, timeout=60, check=True)
    return json.loads(done.stdout)


@pytest.mark.skipif(shutil.which("node") is None, reason="node is needed to run the page's script")
def test_a_choice_reveals_the_judges_of_that_item_only(run):
    run_dir, _ = run
    page = _page(run_dir)
    queue = ReviewQueue.model_validate_json((run_dir / "queue.json").read_bytes())
    audit = next(index for index, entry in enumerate(queue.entries) if entry.audit is not None)
    plain = next(index for index, entry in enumerate(queue.entries) if entry.audit is None)
    out = _run_page_script(page, [(audit, "accept"), (plain, "skip")])
    assert all(item["veiled"] and item["veil_shown"] for item in out["before"])
    first, second = out["after"]
    assert first[audit]["revealed"] and not first[audit]["veil_shown"]
    assert all(item["veiled"] for index, item in enumerate(first) if index != audit)
    assert second[plain]["revealed"] and second[audit]["revealed"]
    assert all(item["veiled"] for index, item in enumerate(second) if index not in (audit, plain))


@pytest.mark.skipif(shutil.which("node") is None, reason="node is needed to run the page's script")
def test_a_choice_restored_from_local_storage_shows_the_judges_of_that_item(run):
    run_dir, _ = run
    page = _page(run_dir)
    queue = ReviewQueue.model_validate_json((run_dir / "queue.json").read_bytes())
    restored = queue.entries[-1].item_id
    saved = {"state": {restored: {"choice": "drop", "fix": None, "decided_at": "2026-12-03T10:00:00.000Z"}}, "current": 0}
    store = {f"golden-review:{queue.queue_sha256}": json.dumps(saved)}
    out = _run_page_script(page, [], store)
    assert [index for index, item in enumerate(out["before"]) if item["revealed"]] == [len(queue.entries) - 1]
    assert all(item["veiled"] for item in out["before"][:-1])
