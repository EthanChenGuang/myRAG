"""The one credential route of the Anthropic clients: the network proxy of the environment.

Every Anthropic client of the tool (and of the drafter's `--proxy-credential` mode) is built with the fixed placeholder
below as its key and the provider's own base address; the outbound proxy puts the saved credential on the request for
the provider's host. No flag or variable takes a key. Before a client is built, `assert_proxy_route()` looks only at the
presence of the names below in the process environment (never at a value) and stops the command when one is set, so a
configured key can never be sent instead.
"""

import os
from collections.abc import Mapping

PROXY_PLACEHOLDER_KEY = "sk-ant-proxy-injected-placeholder"
PROVIDER_BASE_URL = "https://api.anthropic.com"
REFUSED_VARIABLES: tuple[str, ...] = ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "FT_ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL")


class CredentialRouteError(ValueError):
    """A refused variable is set; the message names the variable and never its value."""


def set_refused_variables(environ: Mapping[str, str] | None = None) -> list[str]:
    """The refused names present in the environment (presence only)."""
    names = os.environ.keys() if environ is None else environ.keys()
    present = set(names)
    return [name for name in REFUSED_VARIABLES if name in present]


def assert_proxy_route(environ: Mapping[str, str] | None = None) -> None:
    found = set_refused_variables(environ)
    if found:
        raise CredentialRouteError(
            f"{found[0]} is set: unset it; the only credential route is the network proxy of the environment"
        )
