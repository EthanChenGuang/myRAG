"""The one credential route of the Anthropic clients: the environment variable `MYRAG_EVAL_ANTHROPIC_KEY`.

The name is not one an SDK reads by itself, so no client picks the key up implicitly. `resolve_anthropic_key()` returns
the key and stops the command (exit 2) when it is missing or empty, when a standard Anthropic key variable is present
(presence only) or when `ANTHROPIC_BASE_URL` names another address. Messages name a variable, never a value. The key is
passed only to the client constructor, together with the provider's address given explicitly.
"""

import os
from collections.abc import Mapping

KEY_VARIABLE = "MYRAG_EVAL_ANTHROPIC_KEY"
BASE_URL_VARIABLE = "ANTHROPIC_BASE_URL"
PROVIDER_BASE_URL = "https://api.anthropic.com"
ACCEPTED_BASE_URLS = frozenset({PROVIDER_BASE_URL, PROVIDER_BASE_URL + "/"})
REFUSED_VARIABLES: tuple[str, ...] = ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "FT_ANTHROPIC_API_KEY")


class CredentialRouteError(ValueError):
    """The credential route is not usable; the message names the variable and never its value."""


def set_refused_variables(environ: Mapping[str, str] | None = None) -> list[str]:
    """The refused names present in the environment (presence only)."""
    present = set((os.environ if environ is None else environ).keys())
    return [name for name in REFUSED_VARIABLES if name in present]


def resolve_anthropic_key(environ: Mapping[str, str] | None = None) -> str:
    env = os.environ if environ is None else environ
    found = set_refused_variables(env)
    if found:
        raise CredentialRouteError(f"{found[0]} is set: unset it; the only Anthropic key this tool reads is {KEY_VARIABLE}")
    if BASE_URL_VARIABLE in env and env[BASE_URL_VARIABLE] not in ACCEPTED_BASE_URLS:
        raise CredentialRouteError(f"{BASE_URL_VARIABLE} names another address: unset it or set it to {PROVIDER_BASE_URL}")
    key = env.get(KEY_VARIABLE) or ""
    if not key.strip():
        raise CredentialRouteError(f"{KEY_VARIABLE} is not set or empty: set it to the Anthropic key")
    # the HTTP layer quotes an illegal header value in its error text, so such a key never reaches a request
    if not all("!" <= char <= "~" for char in key):
        raise CredentialRouteError(f"{KEY_VARIABLE} holds whitespace or a character a request header cannot carry")
    return key
