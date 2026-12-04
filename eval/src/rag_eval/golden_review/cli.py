"""python -m rag_eval.golden_review <command>: review a machine-drafted golden file with several judges and a person.

Commands: prepare, estimate, judge, collect, translate, consensus, queue, decide, assemble, report, run,
credential-check. The router judge reads OPENROUTER_API_KEY; every Anthropic client is built with the key from
MYRAG_EVAL_ANTHROPIC_KEY (credentials.py), and a missing key or a refused variable stops the command. Output is counts,
ids, hashes, tokens and dollars; no item text. Every output path must be a git-ignored private path (exit 6). Exit codes: see errors.py.
"""

import argparse
import math
import os
import sys
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

from rag_sidecar.contracts.golden_review import (
    GoldenReviewConfig,
    JudgeRecord,
    ReviewJudge,
    ReviewPacket,
    ReviewReport,
)

from rag_eval.draft import writer
from rag_eval.finetune.llm import Usage
from rag_eval.golden_review import (
    anthropic_client,
    dispatch,
    estimate,
    openrouter_client,
    pipeline,
    translate,
)
from rag_eval.golden_review.config import (
    DEFAULT_CONFIG,
    check_prompts,
    judge_prompt_sha256,
    judge_system_text,
    load_config,
)
from rag_eval.golden_review.credentials import resolve_anthropic_key
from rag_eval.golden_review.errors import (
    EXIT_BUDGET,
    EXIT_INVALID,
    EXIT_OK,
    EXIT_UNAVAILABLE,
    exit_code_for,
    message_for,
)
from rag_eval.golden_review.fixture import run_fixture
from rag_eval.golden_review.judges import checked_record, verdict_path
from rag_eval.golden_review.store import (
    InputError,
    append_jsonl,
    read_json,
    read_jsonl,
    run_lock,
)
from rag_eval.paths import resolve_cli_path

PREFIX = "[Golden Review]"
DECISIONS_LOCK = "decisions"
ROUTER_TRANSPORT: Any = None
ANTHROPIC_CLIENT_FACTORY: Any = None
SLEEP: Callable[[float], None] = time.sleep
CLOCK: Callable[[], float] = time.monotonic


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


def _only_split(config: GoldenReviewConfig, option: str | None) -> GoldenReviewConfig:
    """`--only-split` may narrow an unset `consensus.only_split`; it never contradicts a configured one. Only items
    labelled `dev` are reviewed, so the option takes `dev` alone (and the contract allows `dev` or unset)."""
    if option is None:
        return config
    configured = config.consensus.only_split
    if configured is not None:
        if configured != option:
            raise InputError(f"--only-split {option} contradicts the configured only_split {configured}")
        return config
    return config.model_copy(update={"consensus": config.consensus.model_copy(update={"only_split": option})})


def cmd_prepare(argv: list[str]) -> int:
    parser = _parser("prepare")
    parser.add_argument("--golden", required=True)
    parser.add_argument("--chunks", required=True)
    parser.add_argument("--lists", nargs="+", default=[])
    parser.add_argument("--lexical")
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--out", required=True)
    parser.add_argument("--only-split", choices=["dev"])
    parser.add_argument("--near-dup-against", nargs="+", default=[])
    args = parser.parse_args(argv)
    run_dir = _run_dir(args.out)
    config = _only_split(_config(args), args.only_split)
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
    """One request's reservation as a Usage. On route anthropic_direct the system block carries a 1h cache marker and
    can be charged as a cache write (2x the input price, `anthropic_client.usage_cost`), so its tokens are counted that
    many times: the reservation is never below what the request can cost."""
    system = estimate.prompt_tokens(estimate.JUDGE_PROMPTS)
    if judge.route == "anthropic_direct":
        system = math.ceil(system * anthropic_client.CACHE_WRITE_1H_MULTIPLIER)
    return lambda packet: Usage(system + estimate.packet_tokens(packet), judge.max_output_tokens)


def _print_judge_run(key: str, run: dispatch.JudgeRun, budget) -> None:
    print(
        f"{PREFIX} judge {key}: sent={run.sent} verdicts={run.verdicts} errors={run.errors} left={run.left} "
        f"tokens in={run.input_tokens} out={run.output_tokens} usd={run.cost_usd:.4f} "
        f"cumulative usd={budget.cumulative_usd:.4f} limit usd={budget.limit_usd:.4f}"
    )


def _anthropic_client() -> Any:
    return anthropic_client.build_client(ANTHROPIC_CLIENT_FACTORY)


def _run_plain(args, run_dir, config, judge, budget, packets, client) -> dispatch.JudgeRun:
    try:
        return dispatch.run_judge(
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
        close = getattr(client, "close", None)
        if close is not None and isinstance(client, openrouter_client.OpenRouterJudge):
            close()


def _batch_estimate(judge: ReviewJudge, packet: ReviewPacket) -> float:
    system = estimate.prompt_tokens(estimate.JUDGE_PROMPTS)
    return anthropic_client.estimate_cost(system, estimate.packet_tokens(packet), judge.max_output_tokens, judge.price, batch=True)


def _packets_by_hash(run_dir: Path) -> dict[tuple[str, str], ReviewPacket]:
    packets = [*pipeline.load_packets(run_dir), *pipeline.load_packets(run_dir, "fix", missing_ok=True)]
    return {(packet.round, packet.packet_sha256): packet for packet in packets}


def _collect_judge(run_dir: Path, judge: ReviewJudge, client: Any) -> tuple[int, int, int, int]:
    """Collects every ended open batch of the judge: (records, verdicts, errors, batches still open)."""
    packets = _packets_by_hash(run_dir)
    records = verdicts = errors = still_open = 0
    for state in anthropic_client.open_batches(run_dir, judge.key):
        if not anthropic_client.batch_ended(client, state.batch_id):
            still_open += 1
            continue
        for record in anthropic_client.collect_judge_batch(client, state, judge, packets):
            path = verdict_path(run_dir, judge.key, record.round)
            done = {(r.item_id, r.packet_sha256, r.attempt) for r in read_jsonl(path, JudgeRecord, missing_ok=True)}
            if (record.item_id, record.packet_sha256, record.attempt) in done:
                continue
            packet = packets.get((record.round, record.packet_sha256))
            if packet is not None:
                record = checked_record(record, packet)
            append_jsonl(path, record)
            records += 1
            verdicts += record.verdict is not None
            errors += record.verdict is None
        anthropic_client.mark_collected(run_dir, state)
    return records, verdicts, errors, still_open


def _judge_batch(args, run_dir: Path, config: GoldenReviewConfig, judge: ReviewJudge, limit: float, packets) -> int:
    open_states = anthropic_client.open_batches(run_dir, judge.key)
    budget = dispatch.DollarBudget(limit, judge.price)
    budget.prior_usd = dispatch.recorded_cost(run_dir, judge) + sum(state.reserved_usd for state in open_states)
    in_flight = frozenset((item.round, item.packet_sha256 or "") for state in open_states for item in state.items)
    prompt = judge_prompt_sha256(config)
    pending = dispatch.pending_packets(packets, run_dir, judge.key, prompt, config.consensus.max_attempts, in_flight=in_flight)
    if args.limit is not None:
        pending = pending[: args.limit]
    fits: list[tuple[ReviewPacket, int, float]] = []
    for packet, attempts in pending:
        reserved = _batch_estimate(judge, packet)
        if not budget.reserve_usd(reserved):
            break
        fits.append((packet, attempts + 1, reserved))
    left = len(pending) - len(fits)
    if fits:
        client = _anthropic_client()
        entries = anthropic_client.judge_batch_entries(judge, fits, judge_system_text())
        state = anthropic_client.submit_batch(client, run_dir, owner=judge.key, kind="judge", prompt_sha256=prompt, entries=entries)
        reserved = sum(entry[2] for entry in fits)
        print(f"{PREFIX} judge {judge.key}: batch {state.batch_id} submitted items={len(fits)} reserved usd={reserved:.4f}")
        if not args.no_wait:
            anthropic_client.wait_for_batch(client, state.batch_id, sleep=SLEEP)
            records, verdicts, errors, still_open = _collect_judge(run_dir, judge, client)
            print(f"{PREFIX} judge {judge.key}: collected records={records} verdicts={verdicts} errors={errors} open batches={still_open}")
    spent = dispatch.recorded_cost(run_dir, judge)
    print(
        f"{PREFIX} judge {judge.key}: submitted={len(fits)} left={left} recorded usd={spent:.4f} "
        f"reserved open usd={sum(s.reserved_usd for s in anthropic_client.open_batches(run_dir, judge.key)):.4f} "
        f"limit usd={budget.limit_usd:.4f}"
    )
    if left:
        print(f"{PREFIX} judge {judge.key}: stopped at the budget, items left={left}", file=sys.stderr)
        return EXIT_BUDGET
    return EXIT_OK


def cmd_judge(argv: list[str]) -> int:
    args = _judge_parser().parse_args(argv)
    run_dir = _run_dir(args.run)
    config = _config(args)
    judge = _judge_of(config, args.judge)
    with run_lock(run_dir, judge.key):
        return _cmd_judge(args, run_dir, config, judge)


def _cmd_judge(args, run_dir: Path, config: GoldenReviewConfig, judge: ReviewJudge) -> int:
    if judge.route == "anthropic_direct":
        resolve_anthropic_key()
        anthropic_client.check_anthropic_judge(judge)
    limit = _judge_limit(judge, args.budget_usd)
    if args.limit is not None and args.limit < 1:
        raise InputError("--limit takes a positive count")
    round_ = "fix" if args.fixes else "first"
    dispatch.DollarBudget(limit, judge.price)  # refuses null prices (exit 2) before anything else happens
    packets = dispatch.seeded_order(pipeline.load_packets(run_dir, round_, missing_ok=args.fixes), args.order_seed)
    if judge.route == "anthropic_direct" and judge.batch:
        return _judge_batch(args, run_dir, config, judge, limit, packets)
    budget = dispatch.judge_budget(run_dir, judge, limit)
    if judge.route == "openrouter":
        client: Any = _router_client(judge)
    else:
        client = _LazyAnthropicJudge(judge)
    run = _run_plain(args, run_dir, config, judge, budget, packets, client)
    _print_judge_run(judge.key, run, budget)
    if run.budget_stopped:
        print(f"{PREFIX} judge {judge.key}: stopped at the budget, items left={run.left}", file=sys.stderr)
        return EXIT_BUDGET
    if run.sent and not run.verdicts:
        print(f"{PREFIX} judge {judge.key}: no verdict from any of {run.sent} requests; the judge is unavailable", file=sys.stderr)
        return EXIT_UNAVAILABLE
    return EXIT_OK


class _LazyAnthropicJudge:
    """Builds the SDK client at the first request, so a run with nothing to send builds none."""

    def __init__(self, judge: ReviewJudge):
        self.judge = judge
        self._inner: anthropic_client.AnthropicJudge | None = None

    def send(self, packet: ReviewPacket, *, attempt: int, prompt_sha256: str):
        if self._inner is None:
            self._inner = anthropic_client.AnthropicJudge(self.judge, client=_anthropic_client(), system_prompt=judge_system_text())
        return self._inner.send(packet, attempt=attempt, prompt_sha256=prompt_sha256)


def cmd_collect(argv: list[str]) -> int:
    parser = _parser("collect")
    parser.add_argument("--run", required=True)
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--judge", required=True)
    args = parser.parse_args(argv)
    run_dir = _run_dir(args.run)
    config = _config(args)
    judge = _judge_of(config, args.judge)
    if judge.route != "anthropic_direct":
        raise InputError(f"judge {judge.key} sends no batches; there is nothing to collect")
    resolve_anthropic_key()
    with run_lock(run_dir, judge.key):
        if not anthropic_client.open_batches(run_dir, judge.key):
            print(f"{PREFIX} collect {judge.key}: no open batch")
            return EXIT_OK
        records, verdicts, errors, still_open = _collect_judge(run_dir, judge, _anthropic_client())
    print(
        f"{PREFIX} collect {judge.key}: records={records} verdicts={verdicts} errors={errors} open batches={still_open} "
        f"recorded usd={dispatch.recorded_cost(run_dir, judge):.4f}"
    )
    return EXIT_OK


def cmd_translate(argv: list[str]) -> int:
    args = _translate_parser().parse_args(argv)
    run_dir = _run_dir(args.run)
    config = _config(args)
    translator = config.translator
    if translator.route == "anthropic_direct":
        resolve_anthropic_key()
    limit = translator.budget_usd
    if args.budget_usd is not None:
        if args.budget_usd < 0 or args.budget_usd > translator.budget_usd:
            raise InputError(f"--budget-usd may only lower the translator's configured limit of {translator.budget_usd:.4f} USD")
        limit = args.budget_usd
    with run_lock(run_dir, translate.OWNER):
        run, budget = translate.run_translate(
            run_dir, config, limit_usd=limit, client_factory=_anthropic_client, no_wait=args.no_wait, sleep=SLEEP
        )
    print(
        f"{PREFIX} translate: collected={run.collected} translated={run.translated} errors={run.errors} "
        f"submitted={run.submitted} left={run.left} open batches={run.open_batches} "
        f"recorded usd={translate.recorded_cost(run_dir, translator):.4f} limit usd={budget.limit_usd:.4f}"
    )
    if run.budget_stopped:
        print(f"{PREFIX} translate: stopped at the budget, items left={run.left}", file=sys.stderr)
        return EXIT_BUDGET
    return EXIT_OK


def cmd_credential_check(argv: list[str]) -> int:
    parser = _parser("credential-check")
    parser.parse_args(argv)
    client = _anthropic_client()
    check = anthropic_client.credential_check(client, sleep=SLEEP, clock=CLOCK)
    for line in anthropic_client.credential_lines(check):
        print(f"{PREFIX} {line}")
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
    with run_lock(run_dir, DECISIONS_LOCK):
        plan = pipeline.run_decide(run_dir, _config(args), resolve_cli_path(args.golden), resolve_cli_path(args.decisions))
    refused = sum(1 for result in plan.results.values() if result.applied is None)
    print(
        f"{PREFIX} decide: fixes={len(plan.results)} fix packets={len(plan.packets)} refused fixes={refused} "
        f"stale decisions={plan.stale}"
    )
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
    "collect": cmd_collect,
    "translate": cmd_translate,
    "credential-check": cmd_credential_check,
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
