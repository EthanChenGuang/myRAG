"""Tenant reference file of `rag:references` (Phase 9 CAP-06, D-39, D-26)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .templated import PatternFlags


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class ReferencePattern(_Contract):
    name: str
    pattern: str
    flags: PatternFlags = "u"


class ReferenceRuleSet(_Contract):
    key_template: str
    document_key_attribute: str
    reference_patterns: list[ReferencePattern]
    unit_patterns: list[ReferencePattern]


class ReferenceAlias(_Contract):
    alias: str
    document_key: str


class TenantReferenceFile(_Contract):
    schema_version: Literal[1] = 1
    rule_set: ReferenceRuleSet | None = None
    aliases: list[ReferenceAlias] = Field(default_factory=list)
