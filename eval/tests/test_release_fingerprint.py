"""Phase 5.3 D-74: the gate-input fingerprint of a full release-gate run."""

import hashlib
import json
import os
from pathlib import Path

from rag_eval.paths import REPO_ROOT
from rag_eval.release_fingerprint import RULE_PATH, build_fingerprint

H = "a" * 64
J = "b" * 64


def _rule(files: list[tuple[str, str]]) -> dict:
    return {
        "schema_version": 1,
        "max_age_days": None,
        "provenance": {"source": "defaults"},
        "non_affecting": [{"pattern": "docs/**", "reason": "prose documentation only"}],
        "always_affecting": [
            {
                "pattern": "eval/config/release-carry-forward.json",
                "reason": "the rule protects itself",
            }
        ],
        "fingerprint_files": [{"name": name, "path": path} for name, path in files],
        "fingerprint_recorded": ["judge_running", "effective_config"],
    }


FILES = [
    ("carry_rule", "eval/config/release-carry-forward.json"),
    ("noise", "eval/config/noise.json"),
    ("lock", "eval/uv.lock"),
]


def _repo(
    tmp_path: Path, files=FILES, rule: dict | None = None, skip: tuple[str, ...] = ()
) -> Path:
    for _, rel in files:
        if rel in skip or rel == str(RULE_PATH):
            continue
        path = tmp_path / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(f"content of {rel}\n".encode())
    rule_path = tmp_path / RULE_PATH
    rule_path.parent.mkdir(parents=True, exist_ok=True)
    rule_path.write_text(
        json.dumps(rule if rule is not None else _rule(files)), encoding="utf-8"
    )
    return tmp_path


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_fingerprint_holds_every_listed_file_and_both_recorded_values(tmp_path):
    root = _repo(tmp_path)
    fp = build_fingerprint(root, judge_running=H, effective_config=J)
    assert fp is not None
    assert sorted(fp.files) == sorted(name for name, _ in FILES)
    for name, rel in FILES:
        assert fp.files[name] == _sha(root / rel)
    assert fp.recorded == {"judge_running": H, "effective_config": J}
    assert fp.golden_set_version is None


def test_missing_file_is_left_out(tmp_path):
    root = _repo(tmp_path, skip=("eval/uv.lock",))
    fp = build_fingerprint(root, judge_running=H, effective_config=J)
    assert fp is not None
    assert "lock" not in fp.files
    assert {"carry_rule", "noise"} <= set(fp.files)


def test_bad_recorded_values_are_left_out(tmp_path):
    root = _repo(tmp_path)
    fp = build_fingerprint(root, judge_running=None, effective_config="ABC")
    assert fp is not None and fp.recorded == {}
    fp = build_fingerprint(root, judge_running="g" * 64, effective_config=J)
    assert fp is not None and fp.recorded == {"effective_config": J}


def test_unusable_rule_gives_none(tmp_path):
    assert build_fingerprint(tmp_path, judge_running=H, effective_config=J) is None
    (tmp_path / RULE_PATH).parent.mkdir(parents=True)
    (tmp_path / RULE_PATH).write_text("{not json", encoding="utf-8")
    assert build_fingerprint(tmp_path, judge_running=H, effective_config=J) is None
    bad = _rule(FILES)
    bad["max_age_days"] = 7
    (tmp_path / RULE_PATH).write_text(json.dumps(bad), encoding="utf-8")
    assert build_fingerprint(tmp_path, judge_running=H, effective_config=J) is None


def test_every_listed_file_missing_gives_none(tmp_path, monkeypatch):
    import rag_eval.release_fingerprint as module

    root = _repo(tmp_path)
    real_inside = module._inside
    rule_text = (root / RULE_PATH).read_bytes()
    monkeypatch.setattr(
        module,
        "_read_rule",
        lambda r: module.ReleaseCarryForwardConfig.model_validate_json(rule_text),
    )
    monkeypatch.setattr(
        module,
        "_inside",
        lambda r, rel: (
            None
            if str(rel) != "eval/fixtures/golden.manifest.json"
            else real_inside(r, rel)
        ),
    )
    assert build_fingerprint(root, judge_running=H, effective_config=J) is None


def test_symlink_is_left_out(tmp_path):
    root = _repo(tmp_path, skip=("eval/uv.lock",))
    (root / "outside.txt").write_text("x", encoding="utf-8")
    os.symlink(root / "outside.txt", root / "eval/uv.lock")
    fp = build_fingerprint(root, judge_running=H, effective_config=J)
    assert fp is not None and "lock" not in fp.files


def test_golden_version_from_the_manifest(tmp_path):
    root = _repo(tmp_path)
    manifest = REPO_ROOT / "eval/fixtures/golden.manifest.json"
    target = root / "eval/fixtures/golden.manifest.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(manifest.read_bytes())
    fp = build_fingerprint(root, judge_running=H, effective_config=J)
    assert fp is not None
    assert (
        fp.golden_set_version
        == json.loads(manifest.read_text(encoding="utf-8"))["version"]
    )
    target.write_text("{}", encoding="utf-8")
    fp = build_fingerprint(root, judge_running=H, effective_config=J)
    assert fp is not None and fp.golden_set_version is None


def test_real_repository_names_equal_the_committed_rule_and_print_nothing(capsys):
    fp = build_fingerprint(REPO_ROOT, judge_running=H, effective_config=J)
    rule = json.loads((REPO_ROOT / RULE_PATH).read_text(encoding="utf-8"))
    assert fp is not None
    assert sorted(fp.files) == sorted(
        entry["name"] for entry in rule["fingerprint_files"]
    )
    assert fp.golden_set_version is not None
    captured = capsys.readouterr()
    assert captured.out == "" and captured.err == ""
