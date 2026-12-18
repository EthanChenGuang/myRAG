"""Bake exactly the Docling checkpoints the parse path loads, then prove they load offline.

The parse path (docling_adapter.build_pipeline_options) and the tiered and preflight path
(presets.pipeline_options through DoclingRangeConverter, which loads from the same baked directory)
run the StandardPdfPipeline with the layout model their options name (Heron on the transformers
engine by default), TableFormer
(fast or accurate) and RapidOCR on onnxruntime for the registry languages. Code, formula and
picture enrichments stay off, so CodeFormulaV2, the figure classifier, the layout ONNX copy
and the torch RapidOCR set are never read and are not downloaded.

Usage (image build only):
    python -m rag_sidecar.parse.model_prefetch download <dir>
    HF_HUB_OFFLINE=1 python -m rag_sidecar.parse.model_prefetch verify <dir>
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

from rag_sidecar.contracts.languages import language_codes
from rag_sidecar.parse.docling_adapter import to_ppocr_code

OCR_BACKEND = "onnxruntime"
TABLE_MODES = ("fast", "accurate")


def ocr_codes() -> list[str]:
    """The PP-OCR codes the parse path can ask RapidOCR for, one per registry language."""
    return sorted({code for language in language_codes() for code in to_ppocr_code([language])})


def rapidocr_specs() -> list[str]:
    return [f"{OCR_BACKEND}:{code}" for code in ocr_codes()]


PRESETS = ("fast", "structured_layout", "structured_full", "structured_ocr")


def parse_path_options(artifacts_path: str | None = None) -> list[Any]:
    """Every PdfPipelineOptions the sidecar can build: each processing profile and each routing preset.

    The preflight's L2 probe converts with the "fast" preset, so it is one of the preset variants.
    """
    from rag_sidecar.contracts import ParseJobRequest
    from rag_sidecar.parse import presets
    from rag_sidecar.parse.docling_adapter import build_pipeline_options
    from rag_sidecar.preflight.config import load_processing_profiles

    languages = list(language_codes())
    variants: list[Any] = []
    for profile in load_processing_profiles().profiles:
        request = ParseJobRequest(
            profile_id=profile.id,
            profile_version=profile.version,
            docling=profile.parser.docling,
            ocr_languages=languages,
            max_tokens=200,
            repeat_table_header=True,
        )
        variants.append(build_pipeline_options(request, artifacts_path=artifacts_path))
    for preset in PRESETS:
        for language in languages:
            variants.append(presets.pipeline_options(preset, [language], artifacts_path=artifacts_path))
    return variants


def layout_repos_of(options: Any) -> tuple[str, str]:
    """The (repo_id, revision) the layout stage of one pipeline resolves under artifacts_path."""
    layout = options.layout_options
    config = layout.model_spec.get_engine_config(layout.engine_options.engine_type)
    return config.repo_id, config.revision


def layout_repos() -> list[tuple[str, str]]:
    return sorted({layout_repos_of(options) for options in parse_path_options()})


def layout_folder(repo_id: str) -> str:
    """The folder name Docling looks for under artifacts_path (resolve_model_artifacts_path)."""
    return repo_id.replace("/", "--")


def download(output_dir: Path) -> None:
    from docling.models.utils.hf_model_download import download_hf_model
    from docling.utils.model_downloader import download_models

    output_dir.mkdir(parents=True, exist_ok=True)
    for repo_id, revision in layout_repos():
        download_hf_model(repo_id=repo_id, revision=revision, local_dir=output_dir / layout_folder(repo_id))
    download_models(
        output_dir,
        with_layout=False,
        with_tableformer=True,
        with_code_formula=False,
        with_picture_classifier=False,
        with_rapidocr=True,
        rapidocr_models=rapidocr_specs(),
    )


def verify(artifacts_dir: Path) -> list[str]:
    """Build every pipeline variant the parse path can request against artifacts_dir.

    The image build runs it with HF_HUB_OFFLINE=1, so a checkpoint missing from artifacts_dir
    fails the build instead of a parse request.
    """
    from docling.datamodel.pipeline_options import (
        OcrMode,
        PdfPipelineOptions,
        RapidOcrOptions,
        TableFormerMode,
    )
    from docling.pipeline.standard_pdf_pipeline import StandardPdfPipeline

    checked: list[str] = []
    for code in ocr_codes():
        for table_mode in TABLE_MODES:
            options = PdfPipelineOptions(artifacts_path=str(artifacts_dir))
            options.do_ocr = True
            options.ocr_options = RapidOcrOptions(backend=OCR_BACKEND, lang=[code], mode=OcrMode.FULL_PAGE)
            options.do_table_structure = True
            options.table_structure_options.mode = TableFormerMode(table_mode)
            StandardPdfPipeline(options)
            checked.append(f"{code}/{table_mode}")
    from rag_sidecar.parse import presets

    first_language = [language_codes()[0]]
    for preset in PRESETS:
        StandardPdfPipeline(presets.pipeline_options(preset, first_language, artifacts_path=str(artifacts_dir)))
        checked.append(f"preset:{preset}")
    return checked


def main(argv: list[str]) -> int:
    if len(argv) != 2 or argv[0] not in ("download", "verify"):
        print("usage: python -m rag_sidecar.parse.model_prefetch download|verify <dir>", file=sys.stderr)
        return 2
    target = Path(argv[1])
    if argv[0] == "download":
        download(target)
        layouts = ",".join(repo for repo, _revision in layout_repos())
        print(f"[Model Prefetch] downloaded layout {layouts}, tableformer, rapidocr {','.join(rapidocr_specs())}")
        return 0
    checked = verify(target)
    print(f"[Model Prefetch] verified offline: {' '.join(checked)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
