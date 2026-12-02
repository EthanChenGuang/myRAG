"""PYR-02: the Python retrieve-token verifier, held to the shared vectors that the TS verifier (the oracle) recorded."""

from __future__ import annotations

import inspect
import json
import re
from pathlib import Path
from typing import Any

import pytest

from rag_sidecar.contracts.retrieve import RetrieveTenantToken
from rag_sidecar.retrieval import token as token_module
from rag_sidecar.retrieval.token import (
    MAX_RETRIEVE_TOKEN_LENGTH,
    MIN_RETRIEVE_SECRET_LENGTH,
    RETRIEVE_TOKEN_AUDIENCE,
    RETRIEVE_TOKEN_TTL_SECONDS,
    RetrieveTokenError,
    verify_retrieve_token,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
VECTOR_FILE = REPO_ROOT / "tests" / "fixtures" / "python-parity" / "retrieve-token.json"
LONE_SURROGATE_MARKER = re.compile(r"\{\{lone-surrogate:([0-9a-f]{4})\}\}")
REASONS = {
    "secret_not_configured",
    "malformed",
    "too_long",
    "bad_signature",
    "bad_version",
    "bad_audience",
    "expired",
    "issued_in_future",
    "payload_mismatch",
}
NON_BMP = "\U0001f600"


def _decode_markers(value: Any) -> Any:
    if isinstance(value, str):
        return LONE_SURROGATE_MARKER.sub(lambda match: chr(int(match.group(1), 16)), value)
    if isinstance(value, list):
        return [_decode_markers(item) for item in value]
    if isinstance(value, dict):
        return {key: _decode_markers(item) for key, item in value.items()}
    return value


def _cases() -> list[dict[str, Any]]:
    return _decode_markers(json.loads(VECTOR_FILE.read_text(encoding="utf-8")))["cases"]


CASES = _cases()


def _verify(source: dict[str, Any]) -> RetrieveTenantToken:
    return verify_retrieve_token(source["token"], secret=source["secret"], now=source["now"], payload=source["payload"])


def assert_same_json(actual: Any, expected: Any, where: str = "$") -> None:
    """Exact equality of parsed JSON values; a bool never equals a number and nothing is rounded."""
    if isinstance(expected, bool) or isinstance(actual, bool):
        assert isinstance(actual, bool) and isinstance(expected, bool) and actual is expected, where
    elif isinstance(expected, list):
        assert isinstance(actual, list) and len(actual) == len(expected), where
        for index, (left, right) in enumerate(zip(actual, expected, strict=True)):
            assert_same_json(left, right, f"{where}[{index}]")
    elif isinstance(expected, dict):
        assert isinstance(actual, dict) and set(actual) == set(expected), f"{where}: {sorted(actual)} != {sorted(expected)}"
        for key, value in expected.items():
            assert_same_json(actual[key], value, f"{where}.{key}")
    else:
        assert actual == expected and type(actual) is type(expected), f"{where}: {actual!r} != {expected!r}"


def test_the_vector_file_holds_valid_and_negative_cases_for_every_reason() -> None:
    assert len({case["name"] for case in CASES}) == len(CASES)
    valid = [case for case in CASES if case["expected"]["ok"] is True]
    negative = [case for case in CASES if case["expected"]["ok"] is not True]
    assert len(valid) >= 8
    assert len(negative) >= 12
    assert {case["expected"]["reason"] for case in negative} == REASONS


def test_the_vector_file_pins_the_lifetime_rule() -> None:
    """Stage-2 WR-01: 0 < exp - iat <= 60 is refused as malformed after the claims model and before expiry."""
    by_name = {case["name"]: case for case in CASES}
    for name in (
        "lifetime_exp_max_safe_integer",
        "lifetime_exp_in_milliseconds",
        "lifetime_exp_before_iat",
        "lifetime_exp_equals_iat",
        "lifetime_iat_zero",
        "lifetime_61s",
        "lifetime_61s_and_expired",
        "lifetime_61s_and_issued_in_future",
        "lifetime_61s_and_payload_mismatch",
    ):
        assert by_name[name]["expected"] == {"ok": False, "status": 401, "reason": "malformed"}, name
    assert by_name["lifetime_60s_valid"]["expected"]["ok"] is True
    assert by_name["signed_resigned_exp_now_plus_1"]["expected"]["ok"] is True
    assert by_name["lifetime_61s_and_other_audience"]["expected"]["reason"] == "bad_audience"


def test_the_vector_file_pins_the_claim_consistency_rule() -> None:
    """Stage-2 WR-02: tk binds uid and oid, am binds ash, ids are lowercase; refused as malformed on both sides."""
    by_name = {case["name"]: case for case in CASES}
    refused = (
        "claims_personal_tenant_of_another_user",
        "claims_personal_with_organization",
        "claims_personal_without_user",
        "claims_single_with_user",
        "claims_single_with_organization",
        "claims_org_without_organization",
        "claims_org_of_another_organization",
        "claims_keys_without_set_hash",
        "claims_admin_all_with_set_hash",
        "claims_off_with_set_hash",
        "claims_uppercase_personal_tenant",
        "claims_uppercase_user_only",
        "claims_uppercase_org_tenant",
        "claims_uppercase_access_key",
    )
    for name in refused:
        assert by_name[name]["expected"] == {"ok": False, "status": 401, "reason": "malformed"}, name
    for name in ("claims_single_resigned_valid", "claims_org_with_other_user_valid", "claims_lowercase_hex_ids_valid"):
        assert by_name[name]["expected"]["ok"] is True, name


def test_the_constants_match_the_ts_module() -> None:
    assert RETRIEVE_TOKEN_AUDIENCE == "rag-retrieve"
    assert MIN_RETRIEVE_SECRET_LENGTH == 32
    assert RETRIEVE_TOKEN_TTL_SECONDS == 60
    assert MAX_RETRIEVE_TOKEN_LENGTH == 16384


@pytest.mark.parametrize("case", CASES, ids=[case["name"] for case in CASES])
def test_verify_retrieve_token_answers_as_the_ts_verifier(case: dict[str, Any]) -> None:
    expected = case["expected"]
    if expected["ok"] is True:
        claims = _verify(case["input"])
        assert isinstance(claims, RetrieveTenantToken)
        assert_same_json(json.loads(json.dumps(claims.model_dump(mode="json"))), expected["claims"])
    else:
        with pytest.raises(RetrieveTokenError) as raised:
            _verify(case["input"])
        assert raised.value.reason == expected["reason"]
        assert raised.value.status == expected["status"]


def test_tenant_and_access_come_from_the_token_claims() -> None:
    case = next(case for case in CASES if case["name"] == "mint_personal_keys_chat")
    claims = _verify(case["input"])
    mint = case["input"]["mint"]
    assert claims.tk == f"u:{mint['user']}"
    assert claims.am == "keys"
    assert list(claims.ak) == sorted(mint["access"]["keys"])
    assert claims.pf == "chat"


def test_the_signature_is_checked_before_the_claims_are_parsed(monkeypatch: pytest.MonkeyPatch) -> None:
    case = next(case for case in CASES if case["name"] == "flipped_signature_character")
    valid = next(case for case in CASES if case["name"] == "mint_personal_keys_chat")

    def parser_reached(*_args: object, **_kwargs: object) -> object:
        raise AssertionError("the claims parser ran")

    monkeypatch.setattr(token_module.json, "loads", parser_reached)
    with pytest.raises(RetrieveTokenError) as raised:
        _verify(case["input"])
    assert raised.value.reason == "bad_signature"
    with pytest.raises(AssertionError, match="the claims parser ran"):
        _verify(valid["input"])


def test_a_non_bmp_secret_is_counted_in_utf16_code_units() -> None:
    usable = f"{'x' * 30}{NON_BMP}"
    unusable = f"{'x' * 29}{NON_BMP}"
    assert len(usable) == 31
    case = next(case for case in CASES if case["name"] == "secret_non_bmp_32_units_31_code_points")
    assert case["input"]["secret"].endswith(NON_BMP) and len(case["input"]["secret"]) == 31
    assert _verify(case["input"]).tk.startswith("u:")
    for secret in (unusable, "", "x" * 31, f"{'x' * 31}\udc80"):
        with pytest.raises(RetrieveTokenError) as raised:
            verify_retrieve_token("a.b", secret=secret, now=0, payload="")
        assert raised.value.reason == "secret_not_configured"
        assert raised.value.status == 503
    with pytest.raises(RetrieveTokenError) as raised:
        verify_retrieve_token("a.b", secret=usable, now=0, payload="")
    assert raised.value.reason == "bad_signature"


@pytest.mark.parametrize("value", [None, 42, b"a.b", ["a.b"]])
def test_a_token_that_is_not_a_string_is_malformed(value: object) -> None:
    secret = next(case for case in CASES if case["name"] == "mint_personal_keys_chat")["input"]["secret"]
    with pytest.raises(RetrieveTokenError) as raised:
        verify_retrieve_token(value, secret=secret, now=0, payload="")  # type: ignore[arg-type]
    assert raised.value.reason == "malformed"


def test_a_payload_that_is_not_a_string_is_a_mismatch() -> None:
    source = dict(next(case for case in CASES if case["name"] == "mint_personal_keys_chat")["input"])
    source["payload"] = None
    with pytest.raises(RetrieveTokenError) as raised:
        _verify(source)
    assert raised.value.reason == "payload_mismatch"


def test_an_error_carries_the_reason_only() -> None:
    for case in CASES:
        if case["expected"]["ok"] is True:
            continue
        source = case["input"]
        with pytest.raises(RetrieveTokenError) as raised:
            _verify(source)
        error = raised.value
        assert str(error) == error.reason
        assert error.args == (error.reason,)
        for text in (str(error), repr(error)):
            for secret_text in (source["token"], source["secret"], source["payload"]):
                if len(secret_text) > 2:
                    assert secret_text not in text


def test_the_verifier_is_synchronous_pure_and_keeps_no_replay_state() -> None:
    assert not inspect.iscoroutinefunction(verify_retrieve_token)
    parameters = inspect.signature(verify_retrieve_token).parameters
    assert [name for name, p in parameters.items() if p.kind is inspect.Parameter.KEYWORD_ONLY] == ["secret", "now", "payload"]
    source = next(case for case in CASES if case["name"] == "mint_personal_keys_chat")["input"]
    first = _verify(source).model_dump(mode="json")
    for _ in range(5):
        assert _verify(source).model_dump(mode="json") == first
    rejected = next(case for case in CASES if case["name"] == "exp_is_now")["input"]
    for _ in range(2):
        with pytest.raises(RetrieveTokenError) as raised:
            _verify(rejected)
        assert raised.value.reason == "expired"


def test_a_float_clock_is_floored_as_the_ts_verifier_floors_milliseconds() -> None:
    source = dict(next(case for case in CASES if case["name"] == "mint_personal_keys_chat")["input"])
    source["now"] = source["now"] + RETRIEVE_TOKEN_TTL_SECONDS - 0.5
    assert _verify(source).exp == source["now"] + 0.5


def test_the_module_does_not_log() -> None:
    text = Path(token_module.__file__).read_text(encoding="utf-8")
    assert "logging" not in text
    assert "print(" not in text
