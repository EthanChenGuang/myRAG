"""The drafter's `claude_categories` option and the draft command's `--proxy-credential` mode (plan 08.1-26 task 3).

No network call: the Claude client is a stub, built through `draft.cli.PROXY_CLIENT_FACTORY` in proxy mode.
"""

import hashlib
import json
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from rag_eval.draft import cli as draft_cli
from rag_eval.draft.claude_drafter import (
    CATEGORY_SHARES,
    TOOL_NAME,
    _system_prompt,
    draft_with_claude,
)
from rag_eval.draft.config import DEFAULT_CONFIG_PATH, load_draft_config
from rag_eval.draft.sources import DirectoryWorkspaceSource
from rag_eval.golden_review import credentials
from rag_eval.paths import REPO_ROOT

CORPUS = REPO_ROOT / "eval" / "fixtures" / "corpus"
# sha256 of `_system_prompt(<the languages of eval/config/draft.json>)` before the option existed (head 4719009e)
PROMPT_BEFORE_SHA256 = "f22281a183cad4318e8331d97e2e88440e095e880d17d0379c10091c75661c5e"
REAL_LOOKING = "sk-ant-api03-" + "Qx5" * 20 + "-test-only-value"
NAMES = [name for name, _ in CATEGORY_SHARES]


def test_without_claude_categories_the_system_prompt_is_byte_identical_to_before():
    config = load_draft_config()
    assert config.claude_categories is None
    prompt = _system_prompt(config.languages)
    assert hashlib.sha256(prompt.encode("utf-8")).hexdigest() == PROMPT_BEFORE_SHA256
    assert _system_prompt(config.languages, None) == prompt


def test_a_subset_of_categories_lists_only_those():
    config = load_draft_config()
    chosen = [NAMES[0], NAMES[2], NAMES[-1]]
    prompt = _system_prompt(config.languages, chosen)
    for name, meaning in CATEGORY_SHARES:
        line = f"- {name}: {meaning}"
        assert (line in prompt) == (name in chosen)


def _write_config(tmp_path, **changes):
    raw = json.loads(DEFAULT_CONFIG_PATH.read_text(encoding="utf-8"))
    raw.update(changes)
    path = tmp_path / "draft.json"
    path.write_text(json.dumps(raw), encoding="utf-8")
    return path


def test_an_unknown_category_is_refused_when_the_configuration_is_loaded(tmp_path):
    with pytest.raises(ValidationError):
        load_draft_config(_write_config(tmp_path, claude_categories=[NAMES[0], "not_a_category"]))
    with pytest.raises(ValidationError):
        load_draft_config(_write_config(tmp_path, claude_categories=[]))
    with pytest.raises(ValidationError):
        load_draft_config(_write_config(tmp_path, claude_categories=[NAMES[0], NAMES[0]]))
    assert load_draft_config(_write_config(tmp_path, claude_categories=[NAMES[1]])).claude_categories == [NAMES[1]]


class StubClaude:
    def __init__(self):
        self.calls: list[dict] = []
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(stop_reason="tool_use", content=[SimpleNamespace(type="tool_use", name=TOOL_NAME, input={"items": []})])


def test_the_drafter_sends_the_narrowed_prompt(tmp_path):
    config = load_draft_config(_write_config(tmp_path, claude_categories=[NAMES[1]]))
    client = StubClaude()
    docs = DirectoryWorkspaceSource(CORPUS).documents()[:2]
    draft_with_claude(docs, 3, config.languages, client, config)
    assert client.calls
    assert client.calls[0]["system"] == _system_prompt(config.languages, [NAMES[1]])
    assert f"- {NAMES[0]}:" not in client.calls[0]["system"]


def test_without_no_answer_the_prompt_asks_for_no_no_answer_items():
    config = load_draft_config()
    quota = "no_answer questions whose answer is not in the workspace"
    assert quota in _system_prompt(config.languages)
    assert quota in _system_prompt(config.languages, ["general", "no_answer"])
    assert quota not in _system_prompt(config.languages, ["general", "table"])
    assert "no_answer" not in _system_prompt(config.languages, ["general", "table"])


def test_drafted_items_of_a_category_not_chosen_are_rejected(tmp_path):
    config = load_draft_config(_write_config(tmp_path, claude_categories=["general", "table"]))
    language = config.languages[0]
    items = [
        {"question": "Which colour is the kettle?", "language": language, "category": "general", "answerable": True,
         "expected_answer": "Blue.", "gold_evidence": [{"document": "kettle.md", "section": "", "quote": "The kettle is blue"}]},
        {"question": "Who painted the moon?", "language": language, "category": "no_answer", "answerable": False},
    ]  # fmt: skip
    client = StubClaude()
    client.messages = SimpleNamespace(
        create=lambda **kwargs: SimpleNamespace(
            stop_reason="tool_use", content=[SimpleNamespace(type="tool_use", name=TOOL_NAME, input={"items": items})]
        )
    )
    docs = DirectoryWorkspaceSource(CORPUS).documents()[:1]
    outcome = draft_with_claude(docs, 2, config.languages, client, config)
    assert [entry.proposal.category for entry in outcome.entries] == ["general"]
    assert "claude item in a category that was not requested" in outcome.rejected


# --- --proxy-credential ------------------------------------------------------------------------------------------


class Factory:
    def __init__(self):
        self.calls: list[dict] = []
        self.client = StubClaude()

    def __call__(self, **kwargs):
        self.calls.append(kwargs)
        return self.client


@pytest.fixture
def private_out(tmp_path, monkeypatch):
    from _private_runs import make_private_root

    private = make_private_root(tmp_path, monkeypatch)
    return private / "draft.jsonl", private / "draft.manifest.json"


@pytest.fixture
def factory(monkeypatch):
    for name in credentials.REFUSED_VARIABLES:
        monkeypatch.delenv(name, raising=False)
    built = Factory()
    monkeypatch.setattr(draft_cli, "PROXY_CLIENT_FACTORY", built)
    return built


def _argv(out, manifest, *extra):
    return ["--source", f"dir:{CORPUS}", "--out", str(out), "--n", "60", "--no-ragas", "--split-manifest", str(manifest), *extra]


def test_proxy_credential_builds_the_client_with_the_placeholder_and_asks_for_no_key(private_out, factory):
    out, manifest = private_out
    assert draft_cli.main(_argv(out, manifest, "--proxy-credential")) == 0
    assert factory.calls == [{"api_key": credentials.PROXY_PLACEHOLDER_KEY, "base_url": credentials.PROVIDER_BASE_URL}]
    assert factory.client.calls, "the drafter did not use the client the command built"


@pytest.mark.parametrize("name", credentials.REFUSED_VARIABLES)
def test_proxy_credential_stops_on_a_set_key_variable_naming_it(name, private_out, factory, monkeypatch, capsys):
    out, manifest = private_out
    monkeypatch.setenv(name, REAL_LOOKING)
    assert draft_cli.main(_argv(out, manifest, "--proxy-credential")) == draft_cli.EXIT_KEYS
    assert factory.calls == []
    captured = capsys.readouterr()
    assert name in captured.err
    assert REAL_LOOKING not in captured.out + captured.err
    assert not out.exists()


def test_without_the_option_the_command_still_asks_for_the_key(private_out, factory, capsys):
    out, manifest = private_out
    assert draft_cli.main(_argv(out, manifest)) == draft_cli.EXIT_KEYS
    assert "ANTHROPIC_API_KEY is not set" in capsys.readouterr().err
    assert factory.calls == []
