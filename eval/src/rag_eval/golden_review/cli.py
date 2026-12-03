"""python -m rag_eval.golden_review <command>: review a machine-drafted golden file with several judges and a person.

Commands: prepare, estimate, judge, translate, consensus, queue, decide, assemble, report, run (`translate` and the
Anthropic route of `judge` parse their options and exit 2 until plan 08.1-26 task 2 adds the batch client). Output is counts, ids, hashes, tokens and
dollars; no item text. Every output path must be a git-ignored private path (exit 6). Exit codes: see errors.py.
"""

import argparse
import os
import sys
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

from rag_sidecar.contracts.golden_review import (
    GoldenReviewConfig,
    ReviewJudge,
    ReviewPacket,
    ReviewReport,
)

from rag_eval.draft import writer
from rag_eval.finetune.llm import Usage
from rag_eval.golden_review import dispatch, estimate, openrouter_client, pipeline
from rag_eval.golden_review.config import (
    DEFAULT_CONFIG,
    check_prompts,
    judge_prompt_sha256,
    judge_system_text,
    load_config,
)
from rag_eval.golden_review.errors import (
    EXIT_BUDGET,
    EXIT_INVALID,
    EXIT_OK,
    NotAvailable,
    exit_code_for,
    message_for,
)
from rag_eval.golden_review.fixture import run_fixture
from rag_eval.golden_review.store import InputError, read_json
from rag_eval.paths import resolve_cli_path

PREFIX = "[Golden Review]"
ROUTER_TRANSPORT: Any = None
SLEEP: Callable[[float], None] = time.sleep


class _Parser(argparse.ArgumentParser):
    def error(self, message: str) -> None:
        raise InputError(f"arguments: {message}")


def _parser(command: str) -> argparse.ArgumentParser:
    return _Parser(prog=f"python -m rag_eval.golden_review {command}", add_help=True)


def _config(args) -> GoldenReviewConfig:
    config = load_config(resolve_cli_path(args.config))
    check_prompts(config)
    return config


def _run_dir(path: str) -> Path:
    run_dir = resolve_cli_path(path)
    writer.assert_private_path(run_dir)
    return run_dir


def _pool(spec: str) -> tuple[str, Path]:
    label, sep, path = spec.partition("=")
    if not sep or not label or not path:
        raise InputError("--lists takes <label>=<run file>")
    return label, resolve_cli_path(path)


def _print_report(report: ReviewReport) -> None:
    for line in pipeline.report_lines(report):
        print(f"{PREFIX} {line}")


def cmd_prepare(argv: list[str]) -> int:
    parser = _parser("prepare")
    parser.add_argument("--golden", required=True)
    parser.add_argument("--chunks", required=True)
    parser.add_argument("--lists", nargs="+", default=[])
    parser.add_argument("--lexical")
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--out", required=True)
    parser.add_argument("--only-split", choices=["dev", "test"])
    parser.add_argument("--near-dup-against", nargs="+", default=[])
    args = parser.parse_args(argv)
    run_dir = _run_dir(args.out)
    config = _config(args)
    if args.only_split is not None:
        config = config.model_copy(update={"consensus": config.consensus.model_copy(update={"only_split": args.only_split})})
    report = pipeline.run_prepare(
        run_dir,
        resolve_cli_path(args.golden),
        resolve_cli_path(args.chunks),
        [_pool(spec) for spec in args.lists],
        resolve_cli_path(args.lexical) if args.lexical else None,
        config,
        near_dup_against=[resolve_cli_path(path) for path in args.near_dup_against],
    )
    print(
        f"{PREFIX} prepare: items={report.items} other split={report.other_split} packets={report.packets} "
        f"quote not found={report.quote_not_found} near duplicate={report.near_duplicate} pools={','.join(report.pools)}"
    )
    return EXIT_OK


def cmd_estimate(argv: list[str]) -> int:
    parser = _parser("estimate")
    parser.add_argument("--run", required=True)
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    args = parser.parse_args(argv)
    run_dir = _run_dir(args.run)
    for line in estimate.estimate_lines(estimate.estimate(run_dir, _config(args))):
        print(f"{PREFIX} {line}")
    return EXIT_OK


def _not_available(command: str, parser: argparse.ArgumentParser) -> Callable[[list[str]], int]:
    """A command of plan 08.1-26: its options are parsed and its run directory checked, then it stops with exit 2."""

    def handler(argv: list[str]) -> int:
        args = parser.parse_args(argv)
        _run_dir(args.run)
        raise NotAvailable(f"{command}: not available in this build")

    return handler


def _judge_parser() -> argparse.ArgumentParser:
    parser = _parser("judge")
    parser.add_argument("--run", required=True)
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--judge", required=True)
    parser.add_argument("--budget-usd", type=float)
    parser.add_argument("--limit", type=int)
    parser.add_argument("--order-seed", type=int)
    parser.add_argument("--fixes", action="store_true")
    parser.add_argument("--no-wait", action="store_true")
    return parser


def _judge_limit(judge: ReviewJudge, budget_usd: float | None) -> float:
    """The configured limit, lowered for this run by --budget-usd; a higher value is refused."""
    if budget_usd is None:
        return judge.budget_usd
    if budget_usd < 0 or budget_usd > judge.budget_usd:
        raise InputError(f"--budget-usd may only lower judge {judge.key}'s configured limit of {judge.budget_usd:.4f} USD")
    return budget_usd


def _judge_of(config: GoldenReviewConfig, key: str) -> ReviewJudge:
    try:
        return config.judge(key)
    except KeyError:
        raise InputError(f"no judge with key {key} in the configuration") from None


def _router_client(judge: ReviewJudge) -> openrouter_client.OpenRouterJudge:
    api_key = os.environ.get(openrouter_client.KEY_ENV, "")
    if not api_key:
        raise InputError(f"{openrouter_client.KEY_ENV} is not set")
    return openrouter_client.OpenRouterJudge(
        judge, api_key=api_key, system_prompt=judge_system_text(), transport=ROUTER_TRANSPORT
    )


def _call_estimate(judge: ReviewJudge) -> Callable[[ReviewPacket], Usage]:
    system = estimate.prompt_tokens(estimate.JUDGE_PROMPTS)
    return lambda packet: Usage(system + estimate.packet_tokens(packet), judge.max_output_tokens)


def _print_judge_run(key: str, run: dispatch.JudgeRun, budget) -> None:
    print(
        f"{PREFIX} judge {key}: sent={run.sent} verdicts={run.verdicts} errors={run.errors} left={run.left} "
        f"tokens in={run.input_tokens} out={run.output_tokens} usd={run.cost_usd:.4f} "
        f"cumulative usd={budget.cumulative_usd:.4f} limit usd={budget.limit_usd:.4f}"
    )


def cmd_judge(argv: list[str]) -> int:
    args = _judge_parser().parse_args(argv)
    run_dir = _run_dir(args.run)
    config = _config(args)
    judge = _judge_of(config, args.judge)
    limit = _judge_limit(judge, args.budget_usd)
    if args.limit is not None and args.limit < 1:
        raise InputError("--limit takes a positive count")
    round_ = "fix" if args.fixes else "first"
    budget = dispatch.judge_budget(run_dir, judge, limit)
    if judge.route != "openrouter":
        raise NotAvailable(f"judge {judge.key}: route {judge.route} is not available in this build")
    packets = dispatch.seeded_order(pipeline.load_packets(run_dir, round_, missing_ok=args.fixes), args.order_seed)
    client = _router_client(judge)
    try:
        run = dispatch.run_judge(
            packets,
            client,
            run_dir,
            judge_prompt_sha256(config),
            max_attempts=config.consensus.max_attempts,
            budget=budget,
            estimate=_call_estimate(judge),
            max_concurrency=config.max_concurrency,
            limit=args.limit,
            sleep=SLEEP,
        )
    finally:
        client.close()
    _print_judge_run(judge.key, run, budget)
    if run.budget_stopped:
        print(f"{PREFIX} judge {judge.key}: stopped at the budget, items left={run.left}", file=sys.stderr)
        return EXIT_BUDGET
    return EXIT_OK


def _translate_parser() -> argparse.ArgumentParser:
    parser = _parser("translate")
    parser.add_argument("--run", required=True)
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--budget-usd", type=float)
    parser.add_argument("--no-wait", action="store_true")
    return parser


def cmd_consensus(argv: list[str]) -> int:
    parser = _parser("consensus")
    parser.add_argument("--run", required=True)
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    args = parser.parse_args(argv)
    run_dir = _run_dir(args.run)
    rows = pipeline.run_consensus(run_dir, _config(args))
    counts: dict[str, int] = {}
    for row in rows:
        counts[row.consensus_class] = counts.get(row.consensus_class, 0) + 1
    print(f"{PREFIX} consensus: " + " ".join(f"{name}={counts[name]}" for name in sorted(counts)))
    return EXIT_OK


def cmd_queue(argv: list[str]) -> int:
    parser = _parser("queue")
    parser.add_argument("--run", required=True)
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--second-sample", action="store_true")
    args = parser.parse_args(argv)
    run_dir = _run_dir(args.run)
    queue = pipeline.run_queue(run_dir, _config(args), second_sample=args.second_sample)
    audit = sum(1 for entry in queue.entries if entry.audit is not None)
    print(f"{PREFIX} queue: entries={len(queue.entries)} audit={audit} sha256 {queue.queue_sha256}")
    return EXIT_OK


def cmd_decide(argv: list[str]) -> int:
    parser = _parser("decide")
    parser.add_argument("--run", required=True)
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--golden", required=True)
    parser.add_argument("--decisions", required=True)
    args = parser.parse_args(argv)
    run_dir = _run_dir(args.run)
    plan = pipeline.run_decide(run_dir, _config(args), resolve_cli_path(args.golden), resolve_cli_path(args.decisions))
    refused = sum(1 for result in plan.results.values() if result.applied is None)
    print(f"{PREFIX} decide: fixes={len(plan.results)} fix packets={len(plan.packets)} refused fixes={refused}")
    return EXIT_OK


def cmd_assemble(argv: list[str]) -> int:
    parser = _parser("assemble")
    parser.add_argument("--run", required=True)
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--golden", required=True)
    parser.add_argument("--out")
    args = parser.parse_args(argv)
    run_dir = _run_dir(args.run)
    out = resolve_cli_path(args.out) if args.out else run_dir / pipeline.REVIEWED
    writer.assert_private_path(out)
    _print_report(pipeline.run_assemble(run_dir, _config(args), resolve_cli_path(args.golden), out))
    return EXIT_OK


def cmd_report(argv: list[str]) -> int:
    parser = _parser("report")
    parser.add_argument("--run", required=True)
    args = parser.parse_args(argv)
    run_dir = _run_dir(args.run)
    _print_report(read_json(run_dir / pipeline.REPORT, ReviewReport))
    return EXIT_OK


def cmd_run(argv: list[str]) -> int:
    parser = _parser("run")
    parser.add_argument("--fixture", required=True, metavar="DIR")
    parser.add_argument("--config")
    args = parser.parse_args(argv)
    result = run_fixture(resolve_cli_path(args.fixture), resolve_cli_path(args.config) if args.config else None)
    if result.exit_code == EXIT_OK:
        print(f"{PREFIX} run: fixture judge calls={result.judge_calls}")
    return result.exit_code


COMMANDS: dict[str, Callable[[list[str]], int]] = {
    "prepare": cmd_prepare,
    "estimate": cmd_estimate,
    "judge": cmd_judge,
    "translate": _not_available("translate", _translate_parser()),
    "consensus": cmd_consensus,
    "queue": cmd_queue,
    "decide": cmd_decide,
    "assemble": cmd_assemble,
    "report": cmd_report,
    "run": cmd_run,
}


def _usage() -> str:
    return "usage: python -m rag_eval.golden_review <command> [options]\ncommands: " + ", ".join(COMMANDS)


def main(argv: list[str] | None = None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    if not args or args[0] not in COMMANDS:
        print(_usage(), file=sys.stderr)
        return EXIT_INVALID
    command, rest = args[0], args[1:]
    if rest in (["-h"], ["--help"]):
        return int(COMMANDS[command](rest) or 0)
    try:
        return int(COMMANDS[command](rest) or 0)
    except SystemExit as exc:
        return int(exc.code or 0)
    except Exception as exc:
        code = exit_code_for(exc)
        if code is None:
            raise
        print(f"{PREFIX} {command}: {message_for(exc)}", file=sys.stderr)
        return code
