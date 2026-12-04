"""Evidence reader of the registered nightly tier (Phase 5.3 D-63 to D-67); not implemented yet."""

from pydantic import BaseModel


class NightlyEvidence(BaseModel):
    pass


def main(argv: list[str] | None = None) -> int:
    return 1
