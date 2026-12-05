import json
import re
from pathlib import Path

SIDECAR_DIR = Path(__file__).resolve().parent.parent
DOCKERFILE = SIDECAR_DIR / "Dockerfile"
RAILWAY_DOCKERFILE = SIDECAR_DIR / "Dockerfile.railway"
RAILWAY_JSON = SIDECAR_DIR / "railway.json"
COPY_MANIFESTS = "COPY pyproject.toml uv.lock ./"
SYNC_FLAGS = ("--locked", "--no-dev", "--no-cache", "--extra docling", "--extra hidden-text")
# Railway watch paths are gitignore-style and rooted at the repository, not the Root Directory.
# Only the build inputs of Dockerfile.railway trigger a rebuild; tests, schemas and docs do not.
WATCH_PATTERNS = (
    "/rag-sidecar/src/**",
    "/rag-sidecar/config/**",
    "/rag-sidecar/pyproject.toml",
    "/rag-sidecar/uv.lock",
    "/rag-sidecar/Dockerfile.railway",
    "/rag-sidecar/railway.json",
    "/rag-sidecar/.dockerignore",
)
UVICORN = "exec /app/.venv/bin/uvicorn rag_sidecar.main:app --host 0.0.0.0 --port ${PORT:-8000}"


def _lines(path: Path) -> list[str]:
    assert path.is_file(), f"{path.name} is missing"
    joined = re.sub(r"\\\n", " ", path.read_text(encoding="utf-8"))
    return [
        re.sub(r"\s+", " ", line.strip())
        for line in joined.splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]


def _docling_stage() -> list[str]:
    stage: list[str] = []
    inside = False
    for line in _lines(DOCKERFILE):
        if line.startswith("FROM "):
            if inside:
                break
            inside = line.endswith(" AS docling")
        if inside:
            stage.append(line)
    assert stage, "the docling stage is missing from Dockerfile"
    return stage


def _railway() -> list[str]:
    return _lines(RAILWAY_DOCKERFILE)


def _comparable(lines: list[str], *, strip: str) -> list[str]:
    kept: list[str] = []
    for line in lines:
        if line == COPY_MANIFESTS or line.startswith(("HEALTHCHECK ", "CMD ")):
            continue
        if line.startswith("RUN "):
            line = re.sub(strip, "", line)
            line = re.sub(r"\s+", " ", line).strip()
        kept.append(line)
    return kept


def _sync_lines(lines: list[str]) -> list[str]:
    return [line for line in lines if line.startswith("RUN ") and "uv sync" in line]


def test_railway_dockerfile_has_one_from_equal_to_the_docling_stage():
    froms = [line for line in _railway() if line.startswith("FROM ")]
    assert froms == [_docling_stage()[0]]


def test_railway_dockerfile_equals_the_docling_stage_except_the_documented_differences():
    railway = _railway()
    assert COPY_MANIFESTS in railway
    first_sync = next(index for index, line in enumerate(railway) if "uv sync" in line)
    assert railway.index(COPY_MANIFESTS) < first_sync

    expected = _comparable(_docling_stage(), strip=r"--mount=\S+")
    actual = _comparable(railway, strip=r"--no-cache(?=\s|$)")
    for index, (want, got) in enumerate(zip(expected, actual)):
        assert want == got, (
            f"instruction {index} differs: docling stage has {want!r}, Dockerfile.railway has {got!r}; "
            "copy the docling stage change into Dockerfile.railway"
        )
    assert len(expected) == len(actual), (
        "Dockerfile.railway and the docling stage have a different number of instructions; "
        "copy the docling stage change into Dockerfile.railway"
    )


def test_railway_dockerfile_has_no_mounts_no_secret_and_runs_locked_as_non_root():
    railway = _railway()
    assert not any("--mount=" in line for line in railway)
    assert not any(
        line.startswith(("ENV ", "ARG ")) and "RAG_SIDECAR_SECRET" in line for line in railway
    )
    assert "USER 10001" in railway
    syncs = _sync_lines(railway)
    assert len(syncs) == 2
    for line in syncs:
        for flag in SYNC_FLAGS:
            assert flag in line, (flag, line)
        assert "--frozen" not in line


def test_railway_healthcheck_reads_port_with_8000_default():
    checks = [line for line in _railway() if line.startswith("HEALTHCHECK ")]
    assert len(checks) == 1
    assert "http://127.0.0.1:${PORT:-8000}/health" in checks[0]


def test_railway_cmd_starts_uvicorn_on_port_with_8000_default():
    cmds = [line for line in _railway() if line.startswith("CMD ")]
    assert len(cmds) == 1
    parsed = json.loads(cmds[0][len("CMD ") :])
    assert parsed[:2] == ["sh", "-c"] and len(parsed) == 3
    assert parsed[2].startswith(UVICORN)
    assert not re.search(r"\buvx?\b", parsed[2].replace("uvicorn", ""))


def test_railway_json_pins_the_dockerfile_healthcheck_and_one_replica_in_eu_west():
    assert RAILWAY_JSON.is_file(), "railway.json is missing"
    config = json.loads(RAILWAY_JSON.read_text(encoding="utf-8"))
    assert config["$schema"] == "https://railway.com/railway.schema.json"
    build, deploy = config["build"], config["deploy"]
    assert build["builder"] == "DOCKERFILE"
    assert build["dockerfilePath"] == "Dockerfile.railway"
    assert (RAILWAY_JSON.parent / build["dockerfilePath"]).is_file()
    assert build["watchPatterns"] == list(WATCH_PATTERNS)
    assert deploy["healthcheckPath"] == "/ready"
    assert deploy["healthcheckTimeout"] == 300
    assert deploy["restartPolicyType"] == "ON_FAILURE"
    assert deploy["sleepApplication"] is False
    assert deploy["multiRegionConfig"] == {"europe-west4-drams3a": {"numReplicas": 1}}
    assert "numReplicas" not in deploy
    assert "startCommand" not in deploy


def test_watch_patterns_cover_every_build_input_of_the_railway_dockerfile():
    copied = set()
    for line in _railway():
        if line.startswith("COPY ") and "--from=" not in line:
            copied.update(line.split()[1:-1])
    watched = {pattern.removeprefix("/rag-sidecar/").removesuffix("/**") for pattern in WATCH_PATTERNS}
    assert copied <= watched, copied - watched
    assert {"Dockerfile.railway", "railway.json", ".dockerignore"} <= watched
    assert not any(part in pattern for pattern in WATCH_PATTERNS for part in ("tests", "schemas", ".md"))
