"""Tenant reference file of `rag:references` (Phase 9 CAP-06, D-39, D-26).

Contracts hold structure and limits only. Pattern safety checks and pattern execution live in the TypeScript validator
and the time-boxed worker (plan 09-08); no SQL function or chunker matches a pattern. Normalisation of markers, document
keys and aliases is TypeScript's (plan 09-08), whose template grammar accepts exactly what this contract accepts.

The file is tenant data and carries no tenant key: the tenant comes only from the verified scope of the command that
imports it (plan 09-11).
"""

from __future__ import annotations

import re
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .ingest import has_backreference
from .omit import omit_none_schema
from .templated import ATTRIBUTE_KEY_PATTERN, PatternFlags

__all__ = [
    "MAX_REFERENCE_ALIASES",
    "MAX_REFERENCE_LEVELS",
    "MAX_REFERENCE_PATTERNS",
    "REFERENCE_LEVEL_PATTERN",
    "ReferenceAlias",
    "ReferencePattern",
    "ReferenceRuleSet",
    "TenantReferenceFile",
    "named_groups",
    "template_levels",
]

MAX_REFERENCE_PATTERNS = 20
MAX_REFERENCE_LEVELS = 8
# The store's limit of aliases per tenant (plan 09-06).
MAX_REFERENCE_ALIASES = 5000
REFERENCE_LEVEL_PATTERN = r"^[a-z][a-z0-9_]{0,23}$"
_DOC_PLACEHOLDER = "doc"
_LEVEL = re.compile(REFERENCE_LEVEL_PATTERN)
_PLACEHOLDER = re.compile(r"\{([^{}]*)\}")

ReferencePatternName = Annotated[str, Field(min_length=1, max_length=80)]
ReferencePatternText = Annotated[str, Field(min_length=1, max_length=200)]
# Not blank: at least one character that is not whitespace (checked by the generated schema too).
ReferenceText = Annotated[str, Field(min_length=1, max_length=200, pattern=r"\S")]


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


def template_levels(template: str) -> list[str]:
    """The level names of a key template: `{doc}` first, then one to eight distinct levels; separators in between."""
    if not template.startswith("{" + _DOC_PLACEHOLDER + "}"):
        raise ValueError("key_template must start with {doc}")
    names: list[str] = []
    position = 0
    for match in _PLACEHOLDER.finditer(template):
        if "{" in template[position : match.start()] or "}" in template[position : match.start()]:
            raise ValueError("key_template has an unbalanced brace")
        names.append(match.group(1))
        position = match.end()
    if "{" in template[position:] or "}" in template[position:]:
        raise ValueError("key_template has an unbalanced brace")
    levels = names[1:]
    if not levels:
        raise ValueError("key_template needs at least one level after {doc}")
    if len(levels) > MAX_REFERENCE_LEVELS:
        raise ValueError(f"key_template holds at most {MAX_REFERENCE_LEVELS} levels")
    for level in levels:
        if level == _DOC_PLACEHOLDER or not _LEVEL.match(level):
            raise ValueError("key_template level names must match " + REFERENCE_LEVEL_PATTERN + " and must not be doc")
    if len(set(levels)) != len(levels):
        raise ValueError("key_template must not repeat a level")
    return levels


def named_groups(pattern: str) -> list[str]:
    """The names of `(?<name>` groups, skipping escapes, character classes and the look-behinds `(?<=` and `(?<!`."""
    names: list[str] = []
    index = 0
    in_class = False
    while index < len(pattern):
        char = pattern[index]
        if char == "\\":
            index += 2
            continue
        if in_class:
            if char == "]":
                in_class = False
            index += 1
            continue
        if char == "[":
            in_class = True
            index += 1
            continue
        if pattern.startswith("(?<", index) and pattern[index + 3 : index + 4] not in ("=", "!"):
            end = pattern.find(">", index + 3)
            if end == -1:
                raise ValueError("a named group is not closed")
            names.append(pattern[index + 3 : end])
            index = end + 1
            continue
        index += 1
    return names


class ReferencePattern(_Contract):
    name: ReferencePatternName
    pattern: ReferencePatternText
    flags: PatternFlags = "u"

    @model_validator(mode="after")
    def _pattern_is_plain(self) -> ReferencePattern:
        if has_backreference(self.pattern):
            raise ValueError("reference patterns must not use back-references")
        return self


def _unique_names(patterns: list[ReferencePattern], what: str) -> None:
    names = [pattern.name for pattern in patterns]
    if len(set(names)) != len(names):
        raise ValueError(f"{what} names must not repeat")


class ReferenceRuleSet(_Contract):
    """One rule set per tenant (09-RESEARCH-C.md pattern 1): the template fixes the canonical order of the levels."""

    key_template: Annotated[str, Field(min_length=1, max_length=200)]
    document_key_attribute: Annotated[str, Field(pattern=ATTRIBUTE_KEY_PATTERN)]
    reference_patterns: list[ReferencePattern] = Field(min_length=1, max_length=MAX_REFERENCE_PATTERNS)
    unit_patterns: list[ReferencePattern] = Field(min_length=1, max_length=MAX_REFERENCE_PATTERNS)

    @model_validator(mode="after")
    def _groups_follow_the_template(self) -> ReferenceRuleSet:
        levels = set(template_levels(self.key_template))
        _unique_names(self.reference_patterns, "reference pattern")
        _unique_names(self.unit_patterns, "unit pattern")
        for reference in self.reference_patterns:
            groups = named_groups(reference.pattern)
            if any(group != _DOC_PLACEHOLDER and group not in levels for group in groups):
                raise ValueError("a reference pattern may name only doc and the levels of key_template")
            if not any(group in levels for group in groups):
                raise ValueError("a reference pattern must name at least one level of key_template")
        for unit in self.unit_patterns:
            if not unit.pattern.startswith("^"):
                raise ValueError("a unit pattern must start with ^")
            groups = named_groups(unit.pattern)
            if len(groups) != 1 or groups[0] not in levels:
                raise ValueError("a unit pattern must name exactly one group, a level of key_template")
        return self


class ReferenceAlias(_Contract):
    """One alias and the document key it names; an alias naming two keys is ambiguous for the resolver, not refused."""

    alias: ReferenceText
    document_key: ReferenceText


class TenantReferenceFile(_Contract):
    schema_version: Literal[1] = 1
    rule_set: ReferenceRuleSet | None = Field(
        default=None, exclude_if=lambda value: value is None, json_schema_extra=omit_none_schema
    )
    aliases: list[ReferenceAlias] = Field(default_factory=list, max_length=MAX_REFERENCE_ALIASES)

    @model_validator(mode="after")
    def _no_duplicate_pair(self) -> TenantReferenceFile:
        pairs = [(row.alias, row.document_key) for row in self.aliases]
        if len(set(pairs)) != len(pairs):
            raise ValueError("aliases must not repeat an alias and document key pair")
        return self
