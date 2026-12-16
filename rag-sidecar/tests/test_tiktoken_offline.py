"""The sidecar test suite never lets tiktoken fetch an encoding: an empty cache raises a clear error and opens no connection."""

from __future__ import annotations

import socket

import pytest

tiktoken = pytest.importorskip("tiktoken")


def test_an_empty_cache_raises_without_any_connection(monkeypatch: pytest.MonkeyPatch, tmp_path) -> None:
    attempts: list[object] = []

    def refuse_connect(self: socket.socket, address: object) -> None:
        attempts.append(address)
        raise OSError("network disabled in this test")

    monkeypatch.setenv("TIKTOKEN_CACHE_DIR", str(tmp_path))
    monkeypatch.setattr(socket.socket, "connect", refuse_connect)
    monkeypatch.setattr(tiktoken.registry, "ENCODINGS", {})

    error: BaseException | None = None
    try:
        tiktoken.get_encoding("cl100k_base")
    except Exception as caught:  # noqa: BLE001 - the test inspects whatever the load raised
        error = caught
    assert attempts == [], f"tiktoken tried the network: {error!r}"
    assert isinstance(error, RuntimeError), repr(error)
    assert "TIKTOKEN_CACHE_DIR" in str(error)
    assert "fill-tiktoken-cache" in str(error)
    assert list(tmp_path.iterdir()) == []


@pytest.fixture(scope="module")
def _module_scoped_load_attempt() -> BaseException | None:
    try:
        tiktoken.load.read_file("https://openaipublic.blob.core.windows.net/encodings/cl100k_base.tiktoken")
    except Exception as caught:  # noqa: BLE001 - the test inspects whatever the read raised
        return caught
    return None


def test_a_module_scoped_fixture_cannot_download_an_encoding_either(_module_scoped_load_attempt) -> None:
    # A module-scoped fixture is set up before function-scoped autouse fixtures; the guard must already be active there,
    # or a recorder fixture fills an empty cache over the network and only the tests that ran before it fail.
    assert isinstance(_module_scoped_load_attempt, RuntimeError), repr(_module_scoped_load_attempt)
    assert "fill-tiktoken-cache" in str(_module_scoped_load_attempt)
