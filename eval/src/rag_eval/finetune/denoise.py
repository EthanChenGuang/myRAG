"""python -m rag_eval.finetune denoise: judge the mined negatives of complete rows, then audit once more (plan 08.1-15).

The command mines again exactly as `mine --miner vectors` does with no round trip (stored vectors, the same seed and
guards, so the same negatives), then judges the mined negatives of every pair that holds num_negatives of them ("complete
rows", train and dev alike) with the answerability judge of `filter`. Pairs are taken in the order of
Random("<seed>:denoise") over (tenant_key, pair_id), in blocks of --block-pairs, one negative of each pair at a time: in
round r every pair of the block still alive sends its r-th negative (an expert negative is kept and not judged). A negative
is clean when the judge answers not answerable with confidence >= filters.judge_min_confidence; a pair with one negative
that is not clean is dead and gets no further call, because `train` uses negatives only from complete rows.

Verdicts are cached under <bundle>/cache/denoise/ keyed by filters.judge_cache_key(query, chunk content_hash, judge prompt
version, judge model), so a stopped run resumes without calling again. Calls go through BudgetedCalls with
max_concurrency under a meter of --budget-usd less --audit-reserve-usd. A budget stop is not a failure: every pair alive
and not through its last round is unresolved. A batch answered invalid is sent once more in its round; invalid again, its
pairs are unresolved. A failed call exits 1 with the cache kept and nothing else written.

A pair that came through every round keeps its negatives; every other pair (dead, unresolved or incomplete before the run)
loses its mined negatives; pair count, order, split and every other field are unchanged. Then a fresh false-negative audit
(miner.run_fn_audit, seed --audit-seed, no cache) runs under what is left of --budget-usd. Fewer mined negatives left than
mining.fn_audit_sample: exit 7, reports written, no pair file. Audit failed: exit 6, reports written, no pair file. Passed:
the pair files of `mine`, exit 0. denoise-report.json carries counts and ids only; stdout and stderr carry no query or chunk
text (D-31). --dry-run mines, prints the plan and the estimates, builds no client and makes no call.
"""

import argparse
import json
import math
import os
import random
import sys
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal, TextIO

from pydantic import BaseModel, ConfigDict, ValidationError
from rag_sidecar.contracts.finetune import (
    FinetuneConfig,
    FinetuneNegative,
    FinetunePair,
    FnAudit,
    MiningParams,
    MiningReport,
)

from rag_eval.finetune import bundle, miner
from rag_eval.finetune.budget import Budget, BudgetUnenforceable, cost_usd, estimate_tokens, prices_known
from rag_eval.finetune.concurrency import BudgetedCalls
from rag_eval.finetune.config import load_finetune_config
from rag_eval.finetune.encoders import Encoder, EncoderUnavailable, MissingVector
from rag_eval.finetune.filters import judge_cache_key
from rag_eval.finetune.llm import JudgeItem, LLMCallFailed, LLMOutputInvalid, QueryLLM, Usage

REPORT_FILE = "denoise-report.json"
CACHE_DIR = Path("cache") / "denoise"
DEFAULT_AUDIT_SEED = 20261201
DEFAULT_AUDIT_RESERVE_USD = 1.00
DEFAULT_BLOCK_PAIRS = 1000

EXIT_OK = 0
EXIT_FAILED = 1
EXIT_USAGE = 2
EXIT_BUDGET = 5
EXIT_AUDIT = 6
EXIT_TOO_FEW = 7

# The audit's budget stop is BudgetStop on trunk and _BudgetStop on the 08.1-15 branch; both are raised by run_fn_audit.
_AUDIT_BUDGET_STOP: tuple[type[BaseException], ...] = tuple(
    getattr(miner, name) for name in ("BudgetStop", "_BudgetStop") if isinstance(getattr(miner, name, None), type)
)

Item = tuple[FinetunePair, FinetuneNegative]


class DenoiseReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    run_id: str
    judge_model: str
    prompt_version: str
    min_confidence: float
    order_seed: int
    audit_seed: int
    block_pairs: int
    complete_before: int
    judged: int
    cached: int
    answerable: int
    low_confidence: int
    invalid_items: int
    pairs_clean: int
    pairs_dead: int
    pairs_unresolved: int
    complete_after_train: int
    complete_after_dev: int
    negatives_after: int
    budget_stopped: bool
    spent_usd: float
    audit: FnAudit


class _CacheEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answerable: bool
    confidence: float


@dataclass
class DenoiseResult:
    exit_code: int
    denoise_report: DenoiseReport | None = None
    mining_report: MiningReport | None = None
    pairs: list[FinetunePair] = field(default_factory=list)


class _CallFailed(Exception):
    pass


def _print(stream: TextIO, line: str) -> None:
    print(line, file=stream)


def _key(pair: FinetunePair) -> tuple[str, str]:
    return (pair.tenant_key, pair.pair_id)


def denoise_order(candidates: Sequence[FinetunePair], *, seed: int) -> list[FinetunePair]:
    order = sorted(candidates, key=_key)
    random.Random(f"{seed}:denoise").shuffle(order)
    return order


def _estimate(batch: Sequence[Item]) -> Usage:
    """The estimate of run_fn_audit, same constants."""
    return Usage(
        input_tokens=sum(estimate_tokens(p.anchor + n.text, p.language) for p, n in batch)
        + estimate_tokens(" " * miner.JUDGE_ITEM_OVERHEAD_CHARS * len(batch), "en"),
        output_tokens=miner.JUDGE_OUTPUT_TOKENS_PER_ITEM * len(batch),
    )


class _Cache:
    def __init__(self, run_dir: Path, config: FinetuneConfig, content_hash: dict[tuple[str, str], str]):
        self.dir = Path(run_dir) / CACHE_DIR
        self.prompt_version = config.prompts.judge
        self.model = config.judge_model
        self.content_hash = content_hash

    def _path(self, item: Item) -> Path:
        pair, negative = item
        chunk_hash = self.content_hash[(pair.tenant_key, negative.chunk_id)]
        return self.dir / f"{judge_cache_key(pair.anchor, chunk_hash, self.prompt_version, self.model)}.json"

    def get(self, item: Item) -> _CacheEntry | None:
        try:
            return _CacheEntry.model_validate_json(self._path(item).read_text(encoding="utf-8"))
        except (OSError, ValidationError, ValueError):
            return None

    def put(self, item: Item, answerable: bool, confidence: float) -> _CacheEntry:
        for directory in (self.dir.parent, self.dir):
            directory.mkdir(mode=0o700, exist_ok=True)
            os.chmod(directory, 0o700)
        entry = _CacheEntry(answerable=answerable, confidence=confidence)
        payload = json.dumps(entry.model_dump(mode="json"), sort_keys=True) + "\n"
        bundle._atomic_write(self._path(item), payload.encode("utf-8"))
        return entry


@dataclass
class _Counts:
    judged: int = 0
    cached: int = 0
    answerable: int = 0
    low_confidence: int = 0
    invalid_items: int = 0
    budget_stopped: bool = False


State = Literal["clean", "dead", "unresolved"]


def _judge_rounds(
    order: Sequence[FinetunePair],
    *,
    n: int,
    block_pairs: int,
    cache: _Cache,
    llm: QueryLLM,
    meter: Budget,
    config: FinetuneConfig,
) -> tuple[dict[tuple[str, str], State], _Counts]:
    counts = _Counts()
    states: dict[tuple[str, str], State] = {}
    min_confidence = config.filters.judge_min_confidence

    def judge(batch: Sequence[Item]):
        items = [JudgeItem(ref=ref, query=p.anchor, language=p.language, chunk_text=g.text) for ref, (p, g) in enumerate(batch)]
        return llm.judge_answerability(items, prompt_version=config.prompts.judge)

    def record(entry: _CacheEntry) -> bool:
        if entry.answerable:
            counts.answerable += 1
            return False
        if entry.confidence < min_confidence:
            counts.low_confidence += 1
            return False
        return True

    for start in range(0, len(order), block_pairs):
        alive = list(order[start : start + block_pairs])
        if counts.budget_stopped:
            states.update({_key(p): "unresolved" for p in alive})
            continue
        for r in range(n):
            items = [(p, p.negatives[r]) for p in alive if p.negatives[r].negative_source == "mined"]
            clean: dict[tuple[str, str], bool] = {}
            pending: list[Item] = []
            for item in items:
                entry = cache.get(item)
                if entry is None:
                    pending.append(item)
                else:
                    counts.cached += 1
                    clean[_key(item[0])] = record(entry)
            for attempt in range(2):
                if not pending or counts.budget_stopped:
                    break
                calls = BudgetedCalls(
                    list(miner._judge_batches(pending, config.generation.batch_chars)),
                    call=judge,
                    estimate=_estimate,
                    budget=meter,
                    max_concurrency=config.max_concurrency,
                )
                retry: list[Item] = []
                for done in calls:
                    if isinstance(done.error, LLMCallFailed):
                        raise _CallFailed()
                    if done.error is not None or len(done.result.verdicts) != len(done.item):
                        retry.extend(done.item)
                        continue
                    for item, verdict in zip(done.item, done.result.verdicts, strict=True):
                        counts.judged += 1
                        clean[_key(item[0])] = record(cache.put(item, verdict.answerable, verdict.confidence))
                if calls.budget_stopped:
                    counts.budget_stopped = True
                if attempt == 1:
                    counts.invalid_items += len(retry)
                pending = retry
            survivors = []
            for pair in alive:
                if pair.negatives[r].negative_source != "mined":
                    survivors.append(pair)
                elif _key(pair) not in clean:
                    states[_key(pair)] = "unresolved"
                elif clean[_key(pair)]:
                    survivors.append(pair)
                else:
                    states[_key(pair)] = "dead"
            alive = survivors
            if counts.budget_stopped and r < n - 1:
                break
        else:
            states.update({_key(p): "clean" for p in alive})
            continue
        states.update({_key(p): "unresolved" for p in alive})
    return states, counts


def _strip(pairs: Sequence[FinetunePair], states: dict[tuple[str, str], State]) -> list[FinetunePair]:
    out = []
    for pair in pairs:
        if states.get(_key(pair)) == "clean":
            out.append(pair)
        else:
            kept = [g for g in pair.negatives if g.negative_source != "mined"]
            out.append(pair if kept == pair.negatives else pair.model_copy(update={"negatives": kept}))
    return out


def _mining_report(pairs: Sequence[FinetunePair], params: MiningParams, audit: FnAudit) -> MiningReport:
    full = sum(1 for p in pairs if len(p.negatives) >= params.num_negatives)
    return MiningReport(
        miner="vectors",
        pairs=len(pairs),
        with_full_negatives=full,
        pairs_only=len(pairs) - full,
        mean_negatives=(sum(len(p.negatives) for p in pairs) / len(pairs)) if pairs else 0.0,
        round_trip_k=None,
        round_trip_miss=0,
        fn_audit=audit,
        params=params,
    )


def _mine(
    run_dir: Path,
    config: FinetuneConfig,
    params: MiningParams,
    seed: int,
    profile: str | None,
    encoder_factory: Callable[[str], Encoder] | None,
    err: TextIO,
):
    loaded = miner._load_bundle(run_dir)
    pairs, chunks = loaded.pairs, loaded.chunks
    tenants = sorted({p.tenant_key for p in pairs})
    if encoder_factory is None:
        stored = miner._stored_encoders(run_dir, tenants, profile)
        chunks, skipped = miner._restrict_to_stored(pairs, chunks, stored)
        if skipped:
            _print(err, f"[Finetune] denoise: chunks_without_vector={skipped} (left out of the candidate corpus)")

        def production(tenant_key: str) -> Encoder:
            return stored[tenant_key]
    else:
        production = encoder_factory
    mined = miner.mine_vectors(
        pairs,
        chunks,
        production,
        params,
        seed=seed,
        guard_queries=loaded.guard_queries,
        near_dup_ngram=config.filters.near_dup_ngram,
        near_dup_jaccard=config.filters.near_dup_jaccard,
    )
    content_hash = {(c.tenant_key, c.chunk_id): c.content_hash for c in loaded.chunks}
    return loaded, tenants, mined, content_hash


def run_denoise(
    run_dir: Path,
    *,
    budget_usd: float | None,
    config: FinetuneConfig | None = None,
    dry_run: bool = False,
    profile: str | None = None,
    audit_seed: int = DEFAULT_AUDIT_SEED,
    audit_reserve_usd: float = DEFAULT_AUDIT_RESERVE_USD,
    block_pairs: int = DEFAULT_BLOCK_PAIRS,
    llm: QueryLLM | None = None,
    encoder_factory: Callable[[str], Encoder] | None = None,
    out: TextIO | None = None,
    err: TextIO | None = None,
) -> DenoiseResult:
    """`encoder_factory` replaces the stored production vectors (tests only)."""
    out = out or sys.stdout
    err = err or sys.stderr
    config = config or load_finetune_config()
    run_dir = Path(run_dir)
    seed = config.training.seed
    price = config.prices.judge
    try:
        if block_pairs < 1:
            raise miner.MineRefused("block_pairs_invalid: --block-pairs must be at least 1")
        if not math.isfinite(audit_reserve_usd) or audit_reserve_usd < 0:
            raise miner.MineRefused("audit_reserve_invalid: --audit-reserve-usd must be a non-negative amount")
        if budget_usd is None and not dry_run:
            raise miner.MineRefused("budget_required: pass --budget-usd for the judge and the audit")
        if not prices_known(price):
            raise miner.MineRefused("prices_unknown: set prices.judge in finetune.json to enforce --budget-usd")
        if config.mining.fn_audit_sample == 0:
            raise miner.MineRefused("fn_audit_sample_zero: set mining.fn_audit_sample above 0")
        if budget_usd is not None and (not math.isfinite(budget_usd) or budget_usd < audit_reserve_usd):
            raise miner.MineRefused("budget_below_reserve: --budget-usd must cover --audit-reserve-usd")
        params = MiningParams.model_validate({**config.mining.model_dump(), "round_trip_k": None})
        loaded, tenants, mined, content_hash = _mine(run_dir, config, params, seed, profile, encoder_factory, err)
    except miner.MineRefused as exc:
        _print(err, f"[Finetune] denoise refused: {exc.code}")
        return DenoiseResult(exc.exit_code)
    except EncoderUnavailable as exc:
        _print(err, f"[Finetune] denoise refused: encoder_unavailable: {exc}")
        return DenoiseResult(EXIT_USAGE)
    except MissingVector:
        _print(err, "[Finetune] denoise refused: vectors_incomplete")
        return DenoiseResult(EXIT_FAILED)

    n = params.num_negatives
    full = sum(1 for p in mined if len(p.negatives) >= n)
    _print(
        out,
        f"[Finetune] denoise mined run_id={loaded.manifest.run_id} tenants={len(tenants)} pairs={len(mined)} "
        f"train={sum(1 for p in mined if p.split == 'train')} dev={sum(1 for p in mined if p.split == 'dev')} "
        f"with_full_negatives={full} pairs_only={len(mined) - full} "
        f"mean_negatives={(sum(len(p.negatives) for p in mined) / len(mined)) if mined else 0.0:.2f}",
    )
    order = denoise_order([p for p in mined if len(p.negatives) >= n], seed=seed)
    cache = _Cache(run_dir, config, content_hash)

    if dry_run:
        round0 = [(p, p.negatives[0]) for p in order if p.negatives[0].negative_source == "mined"]
        uncached = [item for item in round0 if cache.get(item) is None]
        every = [(p, g) for p in order for g in p.negatives if g.negative_source == "mined"]

        def cost(items: Sequence[Item]) -> float:
            batches = miner._judge_batches(items, config.generation.batch_chars)
            return sum(cost_usd(_estimate(batch), price) or 0.0 for batch in batches)

        _print(
            out,
            f"[Finetune] denoise dry-run run_id={loaded.manifest.run_id} complete_rows={len(order)} "
            f"blocks={math.ceil(len(order) / block_pairs)} round0_items={len(round0)} "
            f"round0_cached={len(round0) - len(uncached)} round0_usd={cost(uncached):.6f} "
            f"worst_case_items={len(every)} worst_case_usd={cost(every):.6f}",
        )
        return DenoiseResult(EXIT_OK, pairs=list(mined))

    if llm is None:
        from rag_eval.finetune.llm import AnthropicQueryLLM

        llm = AnthropicQueryLLM(config)
    try:
        meter = Budget(budget_usd - audit_reserve_usd, price)
    except (BudgetUnenforceable, ValueError) as exc:
        _print(err, f"[Finetune] denoise refused: {str(exc).split(':')[0]}")
        return DenoiseResult(EXIT_USAGE)
    try:
        states, counts = _judge_rounds(
            order, n=n, block_pairs=block_pairs, cache=cache, llm=llm, meter=meter, config=config
        )
    except _CallFailed:
        _print(
            err,
            f"[Finetune] denoise failed: llm_call_failed (spent_usd={meter.spent_usd:.6f}); cache kept, nothing else "
            "written; re-run to resume from the cache",
        )
        return DenoiseResult(EXIT_FAILED)

    result = _strip(mined, states)
    negatives_after = sum(1 for p in result for g in p.negatives if g.negative_source == "mined")
    audit_note = ""
    if negatives_after < params.fn_audit_sample:
        audit = FnAudit(sampled=0, answerable=0, passed=False, skipped=True)
        exit_code = EXIT_TOO_FEW
    else:
        audit_meter = Budget(max(0.0, budget_usd - meter.spent_usd), price)
        try:
            audit = miner.run_fn_audit(
                result,
                llm=llm,
                budget=audit_meter,
                sample_size=params.fn_audit_sample,
                max_upper=params.fn_audit_max_upper,
                seed=audit_seed,
                prompt_version=config.prompts.judge,
                batch_chars=config.generation.batch_chars,
                max_concurrency=config.max_concurrency,
            )
        except _AUDIT_BUDGET_STOP:
            _print(
                err,
                f"[Finetune] denoise stopped: audit budget (spent_usd={meter.spent_usd + audit_meter.spent_usd:.6f}); "
                "cache kept, nothing else written",
            )
            return DenoiseResult(EXIT_BUDGET)
        except (LLMCallFailed, LLMOutputInvalid) as exc:
            code = getattr(exc, "code", "llm_call_failed")
            _print(err, f"[Finetune] denoise failed: fn_audit {code}; cache kept, nothing else written")
            return DenoiseResult(EXIT_FAILED)
        exit_code = EXIT_OK if audit.passed else EXIT_AUDIT
        meter.charge(audit_meter.usage)

    count = {state: sum(1 for s in states.values() if s == state) for state in ("clean", "dead", "unresolved")}
    report = DenoiseReport(
        run_id=loaded.manifest.run_id,
        judge_model=config.judge_model,
        prompt_version=config.prompts.judge,
        min_confidence=config.filters.judge_min_confidence,
        order_seed=seed,
        audit_seed=audit_seed,
        block_pairs=block_pairs,
        complete_before=len(order),
        judged=counts.judged,
        cached=counts.cached,
        answerable=counts.answerable,
        low_confidence=counts.low_confidence,
        invalid_items=counts.invalid_items,
        pairs_clean=count["clean"],
        pairs_dead=count["dead"],
        pairs_unresolved=count["unresolved"],
        complete_after_train=sum(1 for p in result if p.split == "train" and len(p.negatives) >= n),
        complete_after_dev=sum(1 for p in result if p.split == "dev" and len(p.negatives) >= n),
        negatives_after=negatives_after,
        budget_stopped=counts.budget_stopped,
        spent_usd=round(meter.spent_usd, 6),
        audit=audit,
    )
    mining_report = _mining_report(result, params, audit)
    payload = json.dumps(report.model_dump(mode="json"), sort_keys=True, indent=2) + "\n"
    files = dict(loaded.manifest.files)
    files[REPORT_FILE] = bundle._atomic_write(run_dir / REPORT_FILE, payload.encode("utf-8"))
    manifest = loaded.manifest.model_copy(update={"files": files})
    miner._write_outputs(run_dir, manifest, mining_report, result if exit_code == EXIT_OK else None)

    if audit.skipped:
        audit_note = f"fn_audit=not_made sampled=0 answerable=0 upper_95=n/a max={params.fn_audit_max_upper}"
    else:
        audit_note = (
            f"fn_audit={'passed' if audit.passed else 'failed'} sampled={audit.sampled} answerable={audit.answerable} "
            f"upper_95={audit.upper_95:.4f} max={params.fn_audit_max_upper}"
        )
    if exit_code == EXIT_TOO_FEW:
        _print(err, f"[Finetune] denoise stopped: too_few_negatives (left={negatives_after}); no pair file written")
    elif exit_code == EXIT_AUDIT:
        _print(err, "[Finetune] denoise failed: fn_audit upper bound above the limit; no pair file written")
    _print(
        out,
        f"[Finetune] denoise run_id={report.run_id} complete_before={report.complete_before} judged={report.judged} "
        f"cached={report.cached} answerable={report.answerable} low_confidence={report.low_confidence} "
        f"pairs_clean={report.pairs_clean} pairs_dead={report.pairs_dead} pairs_unresolved={report.pairs_unresolved} "
        f"negatives_after={report.negatives_after} budget_stopped={'true' if report.budget_stopped else 'false'} "
        f"spent_usd={report.spent_usd:.6f} {audit_note}",
    )
    return DenoiseResult(exit_code, report, mining_report, result)


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="python -m rag_eval.finetune denoise")
    parser.add_argument("--bundle", required=True, type=Path, help="run directory")
    parser.add_argument("--budget-usd", type=float, default=None, help="limit for the judge and the audit together")
    parser.add_argument("--config", type=Path, default=None, help="finetune.json (default eval/config/finetune.json)")
    parser.add_argument("--dry-run", action="store_true", help="mine and estimate only; no client, no call")
    parser.add_argument("--profile", default=None, help="embedding profile of the stored vectors (default: the only one)")
    parser.add_argument("--audit-seed", type=int, default=DEFAULT_AUDIT_SEED, help="seed of the audit sample")
    parser.add_argument(
        "--audit-reserve-usd", type=float, default=DEFAULT_AUDIT_RESERVE_USD, help="held back from the judge for the audit"
    )
    parser.add_argument("--block-pairs", type=int, default=DEFAULT_BLOCK_PAIRS, help="pairs per block")
    return parser


def main(
    argv: list[str] | None = None,
    *,
    config: FinetuneConfig | None = None,
    llm: QueryLLM | None = None,
    encoder_factory: Callable[[str], Encoder] | None = None,
) -> int:
    try:
        args = _parser().parse_args(argv)
    except SystemExit as exc:
        return EXIT_USAGE if exc.code else EXIT_OK
    if args.block_pairs < 1:
        print("[Finetune] denoise refused: block_pairs_invalid: --block-pairs must be at least 1", file=sys.stderr)
        return EXIT_USAGE
    if not math.isfinite(args.audit_reserve_usd) or args.audit_reserve_usd < 0:
        print("[Finetune] denoise refused: audit_reserve_invalid", file=sys.stderr)
        return EXIT_USAGE
    if config is None:
        try:
            config = load_finetune_config(args.config)
        except (ValueError, OSError):
            print("[Finetune] denoise refused: config_invalid", file=sys.stderr)
            return EXIT_USAGE
    return run_denoise(
        args.bundle,
        budget_usd=args.budget_usd,
        config=config,
        dry_run=args.dry_run,
        profile=args.profile,
        audit_seed=args.audit_seed,
        audit_reserve_usd=args.audit_reserve_usd,
        block_pairs=args.block_pairs,
        llm=llm,
        encoder_factory=encoder_factory,
    ).exit_code
