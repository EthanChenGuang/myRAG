---
status: complete
quick_id: 261204-srb
---
# Quick: slimmer, offline-verified docling model bake and narrower Railway watch paths (exec/quick-sidecar-railway-build)

Base: origin/main 9fd4f8a5. No deploy, no Railway setting changed, no PR. Merging to main starts a Railway build (watched paths changed), so merge only with the owner's consent.

## Root cause
Railway deployment beebcd58 (commit 036062be) failed at Dockerfile.railway step 9/10, `docling-tools models download` (`DeadlineExceeded: stream terminated by RST_STREAM ... CANCEL` while fetching docling-project/CodeFormulaV2 and others). Two things combined:
1. The step downloaded docling's default model set (1.4 GB), about 60% of which the sidecar never loads.
2. `watchPatterns: ["/rag-sidecar/**"]` made a test-only change (train 69, `rag-sidecar/tests/test_release_gate_contracts.py`) rebuild the image, concurrently with the 55691887 build.

## Models the parse path loads (evidence)
`docling_adapter.build_pipeline_options` and `presets.pipeline_options` build `PdfPipelineOptions` with: layout on the default transformers engine (layout-heron), TableFormer fast or accurate, RapidOCR `backend="onnxruntime"` with the PP-OCR codes of the registry languages (`to_ppocr_code`: zh->ch, en, it; all resolve to PP-OCRv6 small det/rec + mobile cls). `do_code_enrichment`, `do_formula_enrichment`, `do_picture_classification`, `do_picture_description`, `do_chart_extraction` stay at their default `False` (asserted for every preset x language in `test_parse_path_loads_only_the_prefetched_models`). Heading hierarchy is rule-based (no model).

| Kept | Size | Dropped | Size |
|---|---|---|---|
| docling-layout-heron (transformers, rev main) | 164 MB | CodeFormulaV2 | 611 MB |
| docling-models v2.3.0 (TableFormer fast 139 MB + accurate 203 MB) | 342 MB | docling-layout-heron-onnx | 164 MB |
| RapidOcr onnxruntime PP-OCRv6 small det/rec + cls | 31 MB | DocumentFigureClassifier-v2.5 | 33 MB |
| | | RapidOCR torch:ch (PP-OCRv4) | ~31 MB |

Total 1.4 GB -> 536 MB (-62%). Same revisions as before (docling 2.150.1 pins them).
Negative controls: without heron-onnx every variant still builds; without docling-models the verify raises `FileNotFoundError .../fast/tm_config.json` (also a test).

## Change
- `rag-sidecar/src/rag_sidecar/parse/model_prefetch.py`: `download <dir>` (layout repo via `download_hf_model`, then `download_models(with_layout=False, with_tableformer=True, with_code_formula=False, with_picture_classifier=False, rapidocr_models=onnxruntime:<code> per registry language)`), `verify <dir>` (builds `StandardPdfPipeline` for every OCR code x table mode with `artifacts_path`).
- `Dockerfile` (docling stage) and `Dockerfile.railway`: the download RUN now runs `model_prefetch download` then `HF_HUB_OFFLINE=1 ... model_prefetch verify` on `$RAG_SIDECAR_DOCLING_ARTIFACTS`; runtime stays offline (artifacts_path set, HF_HOME empty).
- `railway.json` watchPatterns: `/rag-sidecar/src/**`, `/rag-sidecar/config/**`, `pyproject.toml`, `uv.lock`, `Dockerfile.railway`, `railway.json`, `.dockerignore` (Railway docs: gitignore-style, rooted at the repo; negation is supported but not needed with a positive list). tests/, schemas/, *.md and `Dockerfile` (not used by Railway) no longer trigger a build.
- Tests: `tests/test_model_prefetch.py` (new), `tests/test_image_boundary.py` and `tests/test_dockerfile_railway.py` updated (watched set must cover every COPY source).

## Commits
- fcbab292 fix(sidecar): bake only the docling models the parse path loads, verify them offline at build
- 41f17165 ci(sidecar): Railway rebuilds only on build inputs of Dockerfile.railway

## Gates run
- `pytest` full rag-sidecar suite, CI env (chunking + preflight): 3497 passed, 17 skipped. (A first run during a concurrent docker build had 38 timing failures in test_ingest_escalation etc.; clean on rerun, unrelated.)
- docling env: `tests/test_model_prefetch.py tests/test_image_boundary.py tests/test_dockerfile_railway.py` 33 passed (incl. verify against the slim dir).
- `pytest -m real_docling tests/test_real_docling.py` with `HF_HUB_OFFLINE=1`, empty HF_HOME, artifacts = slim dir: 40 passed (real conversions, OCR scans zh/en/it).
- Local `docker build -f Dockerfile.railway` (scratch copy with the session proxy CA injected; not committed): success in 3m10s, prefetch+verify step 45 s, image content 1.78 GB. Container with `--network none` and a throwaway secret: `/health` 200, `/ready` 200 `ready`; `model_prefetch verify /opt/docling-models` OK inside.
- ruff (`--select E,F,W,I,B,UP`) clean on touched files; `check-workflows.py` OK; `check-language-literals` OK; `check-rag-boundary` OK.

## Expected effect on Railway
Model download bytes 1.4 GB -> 536 MB; no CodeFormulaV2 fetch (the step that timed out). Image ~0.9 GB smaller. Model step expected several minutes shorter on Railway (locally 51 s -> 28 s download); the rest of the build (torch wheels) is unchanged. Test/doc/eval-only merges no longer rebuild.

## Operator actions
- Merge with owner consent; that merge triggers one Railway build. Afterwards check `/ready` 200 and one real parse.
- If a future change enables code/formula enrichment, picture classification or the ONNX layout engine, add its checkpoint to `model_prefetch` (the guard test fails first).

## Deferred
None.
