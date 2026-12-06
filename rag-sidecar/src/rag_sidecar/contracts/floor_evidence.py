"""Calibrated similarity floor (D-34): the evidence a live fit writes and the status the CLI prints. Ids, hashes, counts and rates only."""

import re
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

TOKEN_PATTERN = r"^[A-Za-z0-9_.:/=+ -]{0,128}$"
SHA256_PATTERN = r"^[a-f0-9]{64}$"
ISO_TIMESTAMP_PATTERN = r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$"
PROFILE_ID_PATTERN = r"^[a-z0-9][a-z0-9._-]{0,63}$"

_TOKEN = re.compile(TOKEN_PATTERN)

Token = Annotated[str, Field(pattern=TOKEN_PATTERN)]
Sha256 = Annotated[str, Field(pattern=SHA256_PATTERN)]
IsoTimestamp = Annotated[str, Field(pattern=ISO_TIMESTAMP_PATTERN)]
ProfileId = Annotated[str, Field(pattern=PROFILE_ID_PATTERN)]
Rate = Annotated[float, Field(ge=0, le=1)]
OpenUnit = Annotated[float, Field(gt=0, lt=1)]
Count = Annotated[int, Field(ge=0)]
FloorStatusValue = Literal["calibrated", "uncalibrated", "insufficient_data"]


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class FloorProfileRef(_Contract):
    id: ProfileId
    model: Annotated[str, Field(min_length=1, max_length=128, pattern=TOKEN_PATTERN)]
    dims: Annotated[int, Field(ge=1, le=4000)]


class FloorRates(_Contract):
    answerable_count: Count
    no_answer_count: Count
    false_refusal_rate: Rate
    false_refusal_rate_upper_bound: Rate
    false_answer_rate: Rate
    correct_refusal_rate: Rate


class FloorBasisBlock(_Contract):
    basis: Literal["similarity", "floor_similarity"]
    status: FloorStatusValue
    threshold: OpenUnit | None
    incumbent_threshold: OpenUnit
    target_false_refusal: FloorRates
    dev: FloorRates
    holdout: FloorRates
    incumbent_dev: FloorRates
    incumbent_holdout: FloorRates
    holdout_pass_limit: Rate
    excluded_no_similarity: Count


class FloorServedRates(_Contract):
    """Rates over all items when each item is judged with the threshold its request class would be served."""

    dev: FloorRates
    holdout: FloorRates
    incumbent_dev: FloorRates
    incumbent_holdout: FloorRates


class FloorCell(_Contract):
    dimension: Literal["language", "pairing"]
    key: Token
    split: Literal["dev", "test"]
    answerable_count: Count
    no_answer_count: Count
    incumbent_false_refusal_rate: Rate
    false_refusal_rate: Rate
    incumbent_false_answer_rate: Rate
    false_answer_rate: Rate
    gated: bool


class FloorGateBlock(_Contract):
    spec_sha256: Sha256
    spec_version: Annotated[int, Field(ge=1)]
    passed: bool
    validity: Annotated[dict[Token, bool], Field(min_length=1)]
    expressions: Annotated[dict[Token, bool], Field(min_length=1)]
    translated_expressions: dict[Token, bool] | None
    """Checks that decide only whether the translated value is recorded; they never count towards `passed`."""

    @model_validator(mode="after")
    def _passed_means_every_check_passed(self) -> "FloorGateBlock":
        if self.passed and not (all(self.validity.values()) and all(self.expressions.values())):
            raise ValueError("a passed gate has no false validity or expression entry")
        return self


class FloorFittedOn(_Contract):
    tenant_key_sha256: Sha256
    tenant_source: Literal["operator_declared"]
    deployment_mode: Literal["single-tenant", "multi-tenant"]
    multi_tenant_judgment: Literal["not_applicable", "owner_accepted_deployment_wide"]
    golden_manifest_sha256: Sha256
    golden_item_count: Count
    effective_config_sha256: Sha256
    retrieval_config_hash_count: Count
    retrieval_config_hashes_sha256: Sha256
    chunking_profiles: dict[Token, Token]
    lexical_version: Count
    lexical_switches: dict[Token, Token]
    embedding_profiles_switch: Literal["on", "off"]
    query_layer: bool
    translated_floor: bool

    @model_validator(mode="after")
    def _multi_tenant_needs_owner_judgment(self) -> "FloorFittedOn":
        if self.deployment_mode == "multi-tenant" and self.multi_tenant_judgment != "owner_accepted_deployment_wide":
            raise ValueError("a multi-tenant fit needs multi_tenant_judgment owner_accepted_deployment_wide")
        return self


class FloorRunRef(_Contract):
    run_id: Token
    created_at: IsoTimestamp
    item_count: Count
    edge_errors: Count


class FloorTestSplitUse(_Contract):
    ledger_run_id: Token | None
    evaluations: Annotated[int, Field(ge=0, le=1)]


class FloorValues(_Contract):
    context_threshold_calibrated: OpenUnit
    context_threshold_translated_calibrated: OpenUnit | None


def _walk_tokens(value: Any, path: str) -> None:
    if isinstance(value, str):
        if not _TOKEN.fullmatch(value):
            raise ValueError(f"{path} must be a short token (ids, hashes, codes), not free text")
    elif isinstance(value, dict):
        for key, item in value.items():
            if not isinstance(key, str) or not _TOKEN.fullmatch(key):
                raise ValueError(f"a key under {path} must be a short token")
            _walk_tokens(item, f"{path}.{key}")
    elif isinstance(value, list):
        for index, item in enumerate(value):
            _walk_tokens(item, f"{path}[{index}]")


class SimilarityFloorEvidence(_Contract):
    schema_version: Literal[1]
    kind: Literal["similarity_floor"]
    source: Literal["live", "fixture"]
    population: Literal["real", "fixture"]
    status: FloorStatusValue
    profile: FloorProfileRef
    values: FloorValues | None
    text: FloorBasisBlock
    translated: FloorBasisBlock | None
    translated_status: Literal["not_applicable", "recorded", "insufficient_data", "gate_failed"]
    served: FloorServedRates
    cells: list[FloorCell]
    xlg03_gap: Literal["met", "not_met", "insufficient_n"]
    strict_cap_report: Literal["met", "not_met"]
    gate: FloorGateBlock
    fitted_on: FloorFittedOn
    run: FloorRunRef
    test_split: FloorTestSplitUse
    created_at: IsoTimestamp

    @model_validator(mode="after")
    def _consistent(self) -> "SimilarityFloorEvidence":
        _walk_tokens(self.model_dump(mode="json"), "evidence")
        if (self.source == "live") != (self.population == "real"):
            raise ValueError("source live goes with population real, source fixture with population fixture")
        if self.status == "calibrated":
            if self.values is None:
                raise ValueError("calibrated evidence carries values")
            if self.text.threshold is None or self.values.context_threshold_calibrated != self.text.threshold:
                raise ValueError("values.context_threshold_calibrated must equal text.threshold")
        elif self.values is not None:
            raise ValueError("only calibrated evidence carries values")
        translated_value = None if self.values is None else self.values.context_threshold_translated_calibrated
        if self.translated_status == "recorded":
            if self.translated is None or translated_value is None:
                raise ValueError("translated_status recorded needs a translated block and value")
            if self.translated.threshold != translated_value:
                raise ValueError("values.context_threshold_translated_calibrated must equal translated.threshold")
        elif translated_value is not None:
            raise ValueError("a translated value is recorded only with translated_status recorded")
        return self


class FloorServingRef(_Contract):
    id: ProfileId
    model: Annotated[str, Field(min_length=1, max_length=128, pattern=TOKEN_PATTERN)]
    dims: Annotated[int, Field(ge=1, le=4000)]
    status: Token


class SimilarityFloorStatusProfile(_Contract):
    id: ProfileId
    model: Annotated[str, Field(min_length=1, max_length=128, pattern=TOKEN_PATTERN)]
    dims: Annotated[int, Field(ge=1, le=4000)]
    status: Token
    storage: Token
    context_threshold: float | None
    context_threshold_translated: float | None
    context_threshold_calibrated: float | None
    context_threshold_translated_calibrated: float | None
    calibration_id: Sha256 | None
    recorded_at: IsoTimestamp | None
    recorded_by: Token | None
    has_previous: bool
    fitted_on: FloorFittedOn | None
    gate_spec_sha256: Sha256 | None


class SimilarityFloorStatus(_Contract):
    schema_version: Literal[1]
    switch: Literal["on", "off"]
    serving: FloorServingRef | None
    profiles: list[SimilarityFloorStatusProfile]
    chunking_profiles: dict[Token, Token] | None
    chunking_changed: Literal["yes", "no", "unknown"]
