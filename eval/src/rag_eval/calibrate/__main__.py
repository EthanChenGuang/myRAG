import argparse
import json
import os
import sys
from pathlib import Path

from rag_eval.calibrate import cache, dup_clusters, groundedness, groundedness_judge, refusal, scope, tokenizer
from rag_eval.calibrate.refusal import CalibrationError, run_floor_calibration, run_refusal_calibration
from rag_eval.harness_runner import HarnessError
from rag_eval.paths import resolve_cli_path

EXIT_OK = 0
EXIT_USAGE = 2
EXIT_HARNESS = 3


FLOOR_ONLY_CONFLICTS = (("write_thresholds", "--write-thresholds"), ("write_floor", "--write-floor"))


def _floor_only(args: argparse.Namespace) -> int:
    conflicts = [flag for name, flag in FLOOR_ONLY_CONFLICTS if getattr(args, name)]
    if args.floor_basis == "translated":
        conflicts.append("--floor-basis translated")
    try:
        if conflicts:
            raise CalibrationError(f"--floor-only fits the production similarity floor only; it cannot be combined with {', '.join(conflicts)}")
        result = run_floor_calibration(
            resolve_cli_path(args.run_config),
            resolve_cli_path(args.out),
            base_url=args.base_url,
            golden=resolve_cli_path(args.golden),
            fixture_mode=args.fixture_mode,
            gate_spec=resolve_cli_path(args.gate_spec) if args.gate_spec else None,
            registry_status=resolve_cli_path(args.registry_status) if args.registry_status else None,
            tenant_key=args.tenant_key,
            multi_tenant_judgment=args.multi_tenant_judgment,
            ledger_path=resolve_cli_path(args.ledger) if args.ledger else None,
            attempts_dir=resolve_cli_path(args.attempts_dir) if args.attempts_dir else None,
        )
    except HarnessError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_HARNESS
    except (CalibrationError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    fit = result.production_floor
    if fit is not None:
        for name, block in (("text", fit.text), ("translated", fit.translated)):
            if block is None:
                continue
            print(
                f"floor-only fit ({fit.source}) {name} basis {block.basis}: status {block.status} threshold {block.threshold} "
                f"dev answerable {block.dev.answerable_count} no_answer {block.dev.no_answer_count} "
                f"holdout answerable {block.holdout.answerable_count} no_answer {block.holdout.no_answer_count}"
            )
        print(
            f"floor-only fit ({fit.source}): counted {fit.population_counts.counted} basis_verified {fit.basis_verified} "
            f"profile_verified {fit.profile_verified} ledger_run_id {fit.test_split.ledger_run_id or 'none'}"
        )
    print(f"wrote {resolve_cli_path(args.out) / refusal.RESULT_NAME} and {resolve_cli_path(args.out) / refusal.REPORT_NAME}")
    return EXIT_OK


FLOOR_ONLY_FLAGS = (
    ("gate_spec", "--gate-spec"),
    ("registry_status", "--registry-status"),
    ("tenant_key", "--tenant-key"),
    ("multi_tenant_judgment", "--multi-tenant-judgment"),
    ("ledger", "--ledger"),
    ("attempts_dir", "--attempts-dir"),
)


def _refusal(args: argparse.Namespace) -> int:
    if args.floor_only:
        return _floor_only(args)
    stray = [flag for name, flag in FLOOR_ONLY_FLAGS if getattr(args, name) is not None]
    if stray:
        print(f"error: {', '.join(stray)} need --floor-only", file=sys.stderr)
        return EXIT_USAGE
    try:
        result = run_refusal_calibration(
            resolve_cli_path(args.run_config),
            resolve_cli_path(args.out),
            base_url=args.base_url,
            write=args.write_thresholds,
            write_floor=args.write_floor,
            golden=resolve_cli_path(args.golden),
            fixture_mode=args.fixture_mode,
            floor_basis=args.floor_basis,
        )
    except HarnessError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_HARNESS
    except (CalibrationError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    if result.floor_basis == "translated":
        fit = result.translated_floor
        status = fit.status if fit is not None else "uncalibrated"
        value = fit.context_threshold_translated if fit is not None else None
        print(f"translated floor ({result.source}): status {status}, context_threshold_translated {value}")
        print(f"wrote {resolve_cli_path(args.out) / refusal.RESULT_NAME} and {resolve_cli_path(args.out) / refusal.REPORT_NAME}")
        if result.floor_written:
            print(f"wrote the {result.floor_mode} translated fixture floor (status {status}) to {result.floor_path}")
        return EXIT_OK
    counts: dict[str, int] = {}
    for record in result.cells:
        counts[record.cell.status] = counts.get(record.cell.status, 0) + 1
    summary = " ".join(f"{status}={count}" for status, count in sorted(counts.items())) or "no cells"
    print(f"refusal calibration ({result.source}): {summary}")
    print(f"wrote {resolve_cli_path(args.out) / refusal.RESULT_NAME} and {resolve_cli_path(args.out) / refusal.REPORT_NAME}")
    if result.thresholds_written:
        print(f"wrote thresholds to {result.thresholds_path}")
    if result.floor_written:
        floor = result.similarity_floor
        status = floor.status if floor is not None else "uncalibrated"
        print(f"wrote the {result.floor_mode} fixture floor (status {status}) to {result.floor_path}")
        if status != "calibrated":
            print(f"the {result.floor_mode} fixture floor is {status}: no threshold was written, the harness keeps the 0.65 floor for that mode")
    return EXIT_OK


def _dup_clusters(args: argparse.Namespace) -> int:
    out = resolve_cli_path(args.out)
    try:
        result = dup_clusters.run_dup_cluster_calibration(
            out,
            source=args.source,
            pairs_path=resolve_cli_path(args.pairs) if args.pairs is not None else None,
            embedding_profile=args.embedding_profile,
            write_params=args.write_params,
            corpus=args.corpus,
            deployment_mode=args.deployment_mode,
        )
    except HarnessError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_HARNESS
    except (dup_clusters.CalibrationError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    chosen = f"threshold={result.threshold:.4f}" if result.threshold is not None else f"reason={result.reason}"
    print(f"dup-cluster calibration ({result.source}, {result.embedding_profile_id or 'no profile'}): {result.status} {chosen} pairs={result.n_pairs}")
    print(f"wrote {out / dup_clusters.RESULT_NAME} and {out / dup_clusters.REPORT_NAME}")
    if result.params_written:
        print(f"wrote the {result.source} entry to {result.params_path}")
    elif result.write_skipped_reason:
        print(f"not written: {result.write_skipped_reason}")
    return EXIT_OK


def _groundedness(args: argparse.Namespace) -> int:
    pairs = resolve_cli_path(args.pairs)
    out = resolve_cli_path(args.out)
    write = resolve_cli_path(args.write) if args.write is not None else None
    scorer: groundedness.Scorer | None = None
    try:
        if args.scorer == "sidecar":
            scorer = groundedness.SidecarScorer(
                args.sidecar_url or os.environ.get(groundedness.URL_ENV_VAR, ""),
                allow_vectara=args.allow_vectara,
            )
        else:
            if args.allow_vectara:
                raise groundedness.CalibrationError("--allow-vectara needs --scorer sidecar")
            scorer = groundedness.StubScorer(groundedness.load_pairs(pairs))
        result = groundedness.run_groundedness_calibration(pairs, out, scorer=scorer, write=write)
    except (groundedness.CalibrationError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    finally:
        if isinstance(scorer, groundedness.SidecarScorer):
            scorer.close()
    counts: dict[str, int] = {}
    for record in result.cells:
        counts[record.status] = counts.get(record.status, 0) + 1
    summary = " ".join(f"{status}={count}" for status, count in sorted(counts.items())) or "no cells"
    skipped = sum(sum(reasons.values()) for reasons in result.not_checked.values())
    print(f"groundedness calibration ({result.scorer_kind}): {summary} not_checked={skipped}")
    print(f"wrote {out / groundedness.RESULT_NAME} and {out / groundedness.REPORT_NAME}")
    if result.thresholds_written:
        print(f"wrote thresholds to {result.thresholds_path}")
    return EXIT_OK


def _groundedness_judge(args: argparse.Namespace) -> int:
    labelled = resolve_cli_path(args.labelled)
    out = None if args.dry_run else resolve_cli_path(args.out)
    report_dir = resolve_cli_path(args.report_dir)
    try:
        result = groundedness_judge.run_judge_calibration(
            labelled, out, report_dir, judge=args.judge, generator_model=args.generator_model
        )
    except (groundedness_judge.JudgeCalibrationError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    counts: dict[str, int] = {}
    for record in result.languages:
        counts[record.status] = counts.get(record.status, 0) + 1
    summary = " ".join(f"{status}={count}" for status, count in sorted(counts.items())) or "no languages"
    print(f"groundedness-judge calibration ({result.judge_model} {result.judge_version}, {result.source}): {summary}")
    print(f"wrote {report_dir / groundedness_judge.RESULT_NAME} and {report_dir / groundedness_judge.REPORT_NAME}")
    if result.thresholds_written:
        print(f"wrote judge cells to {result.thresholds_path}")
    return EXIT_OK


EXIT_GATE = 1


def _cache(args: argparse.Namespace) -> int:
    pairs = resolve_cli_path(args.pairs)
    out = resolve_cli_path(args.out)
    write = resolve_cli_path(args.write) if args.write is not None else None
    try:
        result, gate_failures, effective = cache.run_cache_calibration(
            pairs,
            out,
            profile_id=args.profile,
            write=write,
            config_path=resolve_cli_path(args.config),
            gate=args.check,
            default_distance=args.default_distance,
        )
    except (cache.CalibrationError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    entry = result.profile
    print(
        f"cache calibration ({entry.embedding_profile_id}): source={entry.source} max_distance={entry.max_distance:.4f}"
        + (f" reason={result.reason}" if result.reason else "")
    )
    print(f"wrote {out / cache.RESULT_NAME} and {out / cache.REPORT_NAME}")
    if write is not None:
        print(f"wrote {write}")
    if gate_failures:
        print(f"near-miss wrong hit at the effective distance {effective:.4f} on: {', '.join(gate_failures)}", file=sys.stderr)
        return EXIT_GATE
    return EXIT_OK


def _scope(args: argparse.Namespace) -> int:
    try:
        result = scope.run_scope_calibration(
            _run_dir(args.report),
            out_path=resolve_cli_path(args.out),
            golden_path=resolve_cli_path(args.golden),
            source=args.source,
            separation_report=resolve_cli_path(args.separation_report) if args.separation_report is not None else None,
            profile_id=args.profile,
        )
    except (scope.ScopeCalibrationError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    cells = " ".join(
        f"{cell.rag_mode}={cell.status}"
        + (f"(t={cell.threshold:.4f},m={cell.margin:.3f})" if cell.threshold is not None and cell.margin is not None else "")
        for cell in result.cells
    )
    skipped = " ".join(f"{reason}={count}" for reason, count in sorted(result.excluded.items()))
    print(f"scope calibration ({result.source}, {result.profile_id}): rows={result.rows} {cells}")
    if skipped:
        print(f"excluded: {skipped}")
    print(f"wrote {result.out_path}")
    return EXIT_OK


def _run_dir(path: Path) -> Path:
    return path if path.is_absolute() or path.exists() else resolve_cli_path(path)


def _tokenizer(args: argparse.Namespace) -> int:
    out = resolve_cli_path(args.out)
    try:
        result = tokenizer.run_tokenizer_calibration(
            [_run_dir(path) for path in args.runs],
            out,
            quantile=args.quantile,
            min_samples=args.min_samples,
            write=not args.dry_run,
        )
    except (tokenizer.CalibrationError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    fitted = " ".join(f"{cell.family}={cell.factor:.4f}(n={cell.samples})" for cell in result.fitted) or "no family measured"
    under = " ".join(f"{family}(n={count})" for family, count in sorted(result.under_sampled.items()))
    skipped = " ".join(f"{reason}={count}" for reason, count in sorted(result.skipped.items()))
    print(f"tokenizer calibration (q={args.quantile}, min {args.min_samples}): {fitted}")
    if under:
        print(f"below the sample minimum, not measured: {under}")
    if skipped:
        print(f"skipped traces: {skipped}")
    if args.dry_run:
        print("dry run, nothing written; fitted cells:")
        print(json.dumps([cell.model_dump(mode="json") for cell in result.fitted], indent=2))
    else:
        print(f"wrote {out}")
    return EXIT_OK


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="rag_eval.calibrate", description="myRAG refusal, groundedness, duplicate-cluster, semantic-cache, scope gate and tokenizer calibration"
    )
    commands = parser.add_subparsers(dest="command", required=True)
    cmd = commands.add_parser("refusal", help="fit per-cell refusal thresholds on dev, check once on the frozen holdout")
    cmd.add_argument("--run-config", required=True, type=Path)
    cmd.add_argument("--out", required=True, type=Path)
    cmd.add_argument("--golden", type=Path, default=refusal.DEFAULT_GOLDEN)
    cmd.add_argument("--base-url", default=None, help="live app base URL; cells are labelled live (default: fake edge, fixture)")
    cmd.add_argument("--fixture-mode", choices=("prechunked", "ingest"), default=None)
    cmd.add_argument("--write-thresholds", action="store_true", help="merge the cells into eval/config/refusal-thresholds.json")
    cmd.add_argument(
        "--write-floor",
        action="store_true",
        help="write only the fixture similarity floor of --fixture-mode into that mode's floor file (eval/config/fixture-score-calibration.json, .ingest.json for ingest) (fixture runs only)",
    )
    cmd.add_argument(
        "--floor-basis",
        choices=("dense", "translated"),
        default="dense",
        help="translated: fit context_threshold_translated on the dev split from traces with a translated variant, reading floor_similarity; "
        "--write-floor then writes eval/config/fixture-score-calibration[.ingest].translated.json; no cells, no --write-thresholds (06.2-47)",
    )
    cmd.add_argument(
        "--floor-only",
        action="store_true",
        help="D-34: fit only the production similarity floor on dev with fit_threshold and check it once on test; no reranker needed, "
        "no cells, no config file written",
    )
    cmd.add_argument("--gate-spec", type=Path, default=None, help="floor-only: the pre-registered gate spec (required with --base-url)")
    cmd.add_argument(
        "--registry-status", type=Path, default=None, help="floor-only: `npm run rag:embedding -- floor-status --json` output (required with --base-url)"
    )
    cmd.add_argument("--tenant-key", default=None, help="floor-only: the tenant the run read; hashed with sha256, never printed (required with --base-url)")
    cmd.add_argument("--multi-tenant-judgment", choices=("owner_accepted_deployment_wide",), default=None)
    cmd.add_argument("--ledger", type=Path, default=None, help="floor-only: test-split ledger (default eval/decisions/test-split-ledger.jsonl)")
    cmd.add_argument("--attempts-dir", type=Path, default=None, help="floor-only: start counts per spec (default eval/out/floor-attempts)")
    cmd.set_defaults(handler=_refusal)
    cmd = commands.add_parser("dup-clusters", help="fit the duplicate-cluster threshold precision first from labelled candidate pairs")
    cmd.add_argument("--out", type=Path, default=dup_clusters.DEFAULT_OUT)
    cmd.add_argument("--source", choices=("fixture", "live"), default="fixture")
    cmd.add_argument("--pairs", type=Path, default=None, help="labelled pairs JSONL (live: required, kept outside the repository)")
    cmd.add_argument("--embedding-profile", default=None, help="embedding profile id the pairs belong to (live: required)")
    cmd.add_argument("--corpus", default=dup_clusters.DEFAULT_CORPUS, help="fixture corpus for the pair harness")
    cmd.add_argument("--deployment-mode", choices=("single-tenant", "multi-tenant"), default="single-tenant")
    cmd.add_argument(
        "--write-params", action="store_true", help="store the profile's entry in eval/config/dup-cluster-params.json (top level unchanged)"
    )
    cmd.set_defaults(handler=_dup_clusters)
    cmd = commands.add_parser(
        "groundedness", help="fit per (scorer, language) groundedness thresholds on dev, check once on test"
    )
    cmd.add_argument("--pairs", type=Path, default=groundedness.DEFAULT_PAIRS, help="labelled pairs JSONL (default: the synthetic fixture)")
    cmd.add_argument("--out", type=Path, default=groundedness.DEFAULT_OUT)
    cmd.add_argument("--scorer", choices=("stub", "sidecar"), default="stub")
    cmd.add_argument("--sidecar-url", default=None, help=f"sidecar base URL (default: ${groundedness.URL_ENV_VAR})")
    cmd.add_argument("--allow-vectara", action="store_true", help="let the sidecar send pairs to Vectara")
    cmd.add_argument(
        "--write",
        nargs="?",
        type=Path,
        const=groundedness.THRESHOLDS_PATH,
        default=None,
        help="merge the cells into a thresholds file (default path: eval/config/groundedness-thresholds.json); live runs on real pairs only",
    )
    cmd.set_defaults(handler=_groundedness)
    cmd = commands.add_parser(
        "groundedness-judge",
        help="fit the judge's max unsupported share per (judge model, judge version, language) on dev, check once on test",
    )
    cmd.add_argument("--judge", required=True, help="fake (the deterministic fake judge) or a judge model id")
    cmd.add_argument("--generator-model", default=None, help="the generator the real judge must differ from (D-25)")
    cmd.add_argument("--labelled", type=Path, default=groundedness_judge.DEFAULT_LABELLED)
    cmd.add_argument(
        "--out",
        type=Path,
        default=groundedness_judge.THRESHOLDS_PATH,
        help="the judge thresholds file to merge the cells into (default eval/config/groundedness-judge-thresholds.json)",
    )
    cmd.add_argument("--report-dir", type=Path, default=groundedness_judge.DEFAULT_REPORT_DIR)
    cmd.add_argument("--dry-run", action="store_true", help="write the report only, no thresholds file")
    cmd.set_defaults(handler=_groundedness_judge)
    cmd = commands.add_parser(
        "cache", help="fit the semantic-cache distance per embedding profile on dev cache pairs, check once on test"
    )
    cmd.add_argument("--pairs", required=True, type=Path, help="cache-pairs.json from npm run test-rag -- --cache-pairs")
    cmd.add_argument("--out", type=Path, default=cache.DEFAULT_OUT)
    cmd.add_argument("--profile", default=None, help="embedding profile id (default: the one the pairs file names)")
    cmd.add_argument("--config", type=Path, default=cache.CONFIG_PATH, help="the calibration file --check reads")
    cmd.add_argument(
        "--write",
        nargs="?",
        type=Path,
        const=cache.CONFIG_PATH,
        default=None,
        help="merge the profile into a calibration file (default path: eval/config/semantic-cache.json)",
    )
    cmd.add_argument("--check", action="store_true", help="exit 1 on any near-miss wrong hit at the effective distance")
    cmd.add_argument(
        "--default-distance",
        type=float,
        default=cache.DEFAULT_MAX_DISTANCE,
        help="RAG_SEMANTIC_CACHE_MAX_DISTANCE, used when the profile has no calibrated entry",
    )
    cmd.set_defaults(handler=_cache)
    cmd = commands.add_parser(
        "scope", help="fit the scope gate threshold and margin per embedding profile and RAG mode on dev, check on the holdout"
    )
    cmd.add_argument("--report", required=True, type=Path, help="output directory of a score-only eval run (traces.jsonl, run.json)")
    cmd.add_argument("--out", type=Path, default=scope.SCOPE_GATE_PATH, help="calibration file (default eval/config/scope-gate.json)")
    cmd.add_argument("--golden", type=Path, default=refusal.DEFAULT_GOLDEN)
    cmd.add_argument(
        "--source", choices=("auto", "live"), default="auto", help="auto: fixture for a fixture-embedder run; live needs --separation-report"
    )
    cmd.add_argument("--separation-report", type=Path, default=None, help="real-embedder separation report.json (D-34 review gate)")
    cmd.add_argument("--profile", default=None, help="embedding profile id; must be the scored run's profile")
    cmd.set_defaults(handler=_scope)
    cmd = commands.add_parser("tokenizer", help="fit per-family token estimate factors from recorded eval runs")
    cmd.add_argument("--runs", required=True, nargs="+", type=Path, help="one or more eval run output directories (traces.jsonl)")
    cmd.add_argument(
        "--out", type=Path, default=tokenizer.CALIBRATION_PATH, help="calibration file (default eval/config/tokenizer-calibration.json)"
    )
    cmd.add_argument("--quantile", type=float, default=tokenizer.DEFAULT_QUANTILE, help="quantile of reported/estimated ratios")
    cmd.add_argument(
        "--min-samples", type=int, default=tokenizer.DEFAULT_MIN_SAMPLES, help="families with fewer samples are not measured"
    )
    cmd.add_argument("--dry-run", action="store_true", help="print the fitted cells without writing")
    cmd.set_defaults(handler=_tokenizer)
    args = parser.parse_args(argv)
    return args.handler(args)


if __name__ == "__main__":
    raise SystemExit(main())
