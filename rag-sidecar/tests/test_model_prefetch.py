import os
import sys
from pathlib import Path
from types import ModuleType, SimpleNamespace

import pytest

pytest.importorskip("docling_core.transforms.chunker.hybrid_chunker")
pytest.importorskip("tiktoken")

from rag_sidecar.contracts import DoclingOptions, ParseJobRequest  # noqa: E402
from rag_sidecar.contracts.languages import language_codes  # noqa: E402
from rag_sidecar.parse import model_prefetch  # noqa: E402
from rag_sidecar.parse.docling_adapter import to_ppocr_code  # noqa: E402


def test_ocr_codes_cover_every_registry_language_once():
    expected = {code for language in language_codes() for code in to_ppocr_code([language])}
    assert model_prefetch.ocr_codes() == sorted(expected)
    assert model_prefetch.rapidocr_specs() == [f"onnxruntime:{code}" for code in sorted(expected)]


def _fake_docling(monkeypatch, calls: dict) -> None:
    def download_hf_model(**kwargs):
        calls.setdefault("hf", []).append(kwargs)
        return kwargs["local_dir"]

    def download_models(output_dir, **kwargs):
        calls["models"] = (output_dir, kwargs)
        return output_dir

    monkeypatch.setattr(model_prefetch, "layout_repos", lambda: [("org/layout-repo", "rev-1")])
    fakes = {
        "docling": ModuleType("docling"),
        "docling.models": ModuleType("docling.models"),
        "docling.models.utils": ModuleType("docling.models.utils"),
        "docling.models.utils.hf_model_download": SimpleNamespace(download_hf_model=download_hf_model),
        "docling.utils": ModuleType("docling.utils"),
        "docling.utils.model_downloader": SimpleNamespace(download_models=download_models),
    }
    for name, module in fakes.items():
        monkeypatch.setitem(sys.modules, name, module)


def test_download_fetches_only_layout_tableformer_and_the_onnx_ocr_set(monkeypatch, tmp_path: Path):
    calls: dict = {}
    _fake_docling(monkeypatch, calls)
    model_prefetch.download(tmp_path / "models")

    assert calls["hf"] == [
        {"repo_id": "org/layout-repo", "revision": "rev-1", "local_dir": tmp_path / "models" / "org--layout-repo"}
    ]
    output_dir, kwargs = calls["models"]
    assert output_dir == tmp_path / "models"
    assert kwargs == {
        "with_layout": False,
        "with_tableformer": True,
        "with_code_formula": False,
        "with_picture_classifier": False,
        "with_rapidocr": True,
        "rapidocr_models": model_prefetch.rapidocr_specs(),
    }


def test_cli_rejects_unknown_commands():
    assert model_prefetch.main([]) == 2
    assert model_prefetch.main(["fetch", "/tmp/x"]) == 2


def test_parse_path_loads_only_the_prefetched_models():
    """Turning on an enrichment or another engine needs its checkpoint added to model_prefetch."""
    pytest.importorskip("docling.datamodel.pipeline_options")
    from rag_sidecar.parse import presets
    from rag_sidecar.parse.docling_adapter import build_pipeline_options

    request = ParseJobRequest(
        profile_id="general@1",
        profile_version=1,
        docling=DoclingOptions(
            ocr=True,
            force_full_page_ocr=True,
            table_mode="fast",
            heading_hierarchy=True,
            generate_picture_images=True,
        ),
        ocr_languages=list(language_codes()),
        max_tokens=200,
        repeat_table_header=True,
    )
    variants = [build_pipeline_options(request)]
    for preset in ("fast", "structured_layout", "structured_full", "structured_ocr"):
        for language in language_codes():
            variants.append(presets.pipeline_options(preset, [language]))
    for options in variants:
        assert not options.do_code_enrichment
        assert not options.do_formula_enrichment
        assert not options.do_picture_classification
        assert not options.do_picture_description
        assert not options.do_chart_extraction
        assert options.layout_options.engine_options.engine_type.value == "transformers"
        assert options.ocr_options.backend == model_prefetch.OCR_BACKEND
        assert set(options.ocr_options.lang) <= set(model_prefetch.ocr_codes())
        if options.do_table_structure:
            assert options.table_structure_options.mode.value in model_prefetch.TABLE_MODES


def test_prefetch_covers_every_layout_model_the_parse_and_preflight_paths_load():
    """The preflight's L2 probe and every tiered preset load their layout model from the baked directory."""
    pytest.importorskip("docling.datamodel.pipeline_options")
    from rag_sidecar.parse import presets
    from rag_sidecar.preflight.l2 import PROBE_L2_PRESET

    baked = set(model_prefetch.layout_repos())
    assert ("docling-project/docling-layout-heron", "main") in baked
    for options in model_prefetch.parse_path_options():
        assert model_prefetch.layout_repos_of(options) in baked
    for language in language_codes():
        preflight = presets.pipeline_options(PROBE_L2_PRESET, [language])
        assert model_prefetch.layout_repos_of(preflight) in baked
    assert PROBE_L2_PRESET in model_prefetch.PRESETS


def test_layout_folder_matches_the_docling_artifacts_lookup():
    assert model_prefetch.layout_folder("docling-project/docling-layout-heron") == "docling-project--docling-layout-heron"


def test_range_conversions_load_from_the_baked_directory(monkeypatch, tmp_path: Path):
    """DoclingRangeConverter (tiered ingest, preflight L2) must not fall back to the hub cache."""
    from rag_sidecar.parse import docling_adapter, presets

    seen: list[str | None] = []

    def fake_options(preset, languages, cfg=None, *, artifacts_path=None, document_timeout_seconds=0.0):
        seen.append(artifacts_path)
        return SimpleNamespace(preset=preset)

    monkeypatch.setattr(presets, "pipeline_options", fake_options)
    monkeypatch.setattr(presets, "build_preset_document_converter", lambda preset, options: object())
    monkeypatch.setattr(docling_adapter, "_PRESET_CONVERTERS", {})
    monkeypatch.setenv("RAG_SIDECAR_DOCLING_ARTIFACTS", str(tmp_path))
    docling_adapter._preset_document_converter("fast", ["en"])
    assert seen == [str(tmp_path)]

    monkeypatch.delenv("RAG_SIDECAR_DOCLING_ARTIFACTS")
    docling_adapter._preset_document_converter("fast", ["en"])
    assert seen == [str(tmp_path), None]


def _baked_artifacts() -> Path:
    pytest.importorskip("docling.pipeline.standard_pdf_pipeline")
    artifacts = os.environ.get("RAG_SIDECAR_DOCLING_ARTIFACTS")
    if not artifacts or not Path(artifacts).is_dir():
        pytest.skip("no baked docling artifacts in this environment")
    return Path(artifacts)


def test_verify_loads_every_variant_from_a_baked_directory():
    checked = model_prefetch.verify(_baked_artifacts())
    assert len(checked) == len(model_prefetch.ocr_codes()) * len(model_prefetch.TABLE_MODES) + len(model_prefetch.PRESETS)


def test_verify_fails_when_a_needed_checkpoint_is_missing(tmp_path: Path):
    baked = _baked_artifacts()
    for entry in baked.iterdir():
        if entry.name != "docling-project--docling-models":
            (tmp_path / entry.name).symlink_to(entry)
    with pytest.raises(FileNotFoundError):
        model_prefetch.verify(tmp_path)
