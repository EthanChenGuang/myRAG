"""The hybrid_search_chunks argument object, mirroring buildRpcArgs in src/lib/rag/backend/pgvector.ts key for key and in order.

The conditional keys follow the TS spread order (include_undated, scopeArgs, effective_on, versionAndIdentifierArgs,
accessRpcArgs); tests/fixtures/python-parity/rpc-args.json holds both sides to the same object. The scan pair is the
resolved denseScanArgs of the TS side and is forwarded as received.
"""

from __future__ import annotations

from typing import Any

from rag_sidecar.retrieval.models import AccessFilter, DenseScan, SearchFilters, VariantSearch


class UnsupportedArgumentError(ValueError):
    """The request needs an argument no key exists for; nothing is sent (fail closed)."""

    def __init__(self, code: str) -> None:
        super().__init__(f"unsupported retrieval argument: {code}")
        self.code = code


def null_if_empty(values: list[str] | None) -> list[str] | None:
    if not values:
        return None
    return list(values)


def scope_args(filters: SearchFilters) -> dict[str, Any]:
    if not filters.scopes:
        return {}
    args: dict[str, Any] = {"p_scopes": list(filters.scopes)}
    if filters.scopes_include_untagged is True:
        args["p_scopes_include_untagged"] = True
    return args


def version_scope_arg(scope: Any) -> dict[str, str] | None:
    if scope is None or scope == "current":
        return None
    if scope == "all":
        return {"mode": "all"}
    arg: dict[str, str] = {"mode": "range"}
    if scope.from_:
        arg["from"] = scope.from_
    if scope.to:
        arg["to"] = scope.to
    return arg


def version_and_identifier_args(variant: VariantSearch) -> dict[str, Any]:
    args: dict[str, Any] = {}
    version = version_scope_arg(variant.version_scope)
    if version:
        args["p_version_scope"] = version
    if variant.identifiers_norm is not None:
        args["p_identifiers_norm"] = list(variant.identifiers_norm)
    return args


def access_rpc_args(access: AccessFilter) -> dict[str, Any]:
    if access.mode == "off":
        return {}
    if access.mode == "admin_all":
        return {"p_access_keys": ["all"], "p_access_all": True}
    if len(access.keys) == 0:
        raise UnsupportedArgumentError("access_keys_missing")
    return {"p_access_keys": list(access.keys), "p_access_all": False}


def build_hybrid_args(tenant_key: str, variant: VariantSearch, access: AccessFilter, scan: DenseScan) -> dict[str, Any]:
    filters = variant.filters
    date_range = filters.date_range
    invoice = filters.invoice
    vector = variant.dense_vector
    args: dict[str, Any] = {
        "p_tenant_key": tenant_key,
        "p_profile_id": variant.embedding_profile_id,
        "p_query_embedding": vector,
        "p_lexical_tokens": list(variant.lexical_tokens),
        "p_dense_limit": variant.dense_limit if vector else 0,
        "p_lexical_limit": variant.lexical_limit,
        "p_date_from": date_range.from_ if date_range is not None else None,
        "p_date_to": date_range.to if date_range is not None else None,
        "p_sources": null_if_empty(filters.sources),
        "p_document_ids": null_if_empty(filters.document_ids),
        "p_doc_types": null_if_empty(filters.doc_types),
        "p_languages": null_if_empty(filters.languages),
        "p_iterative_scan": scan.iterative_scan,
        "p_exact_scan_cutoff": scan.exact_scan_cutoff,
        "p_lexical_languages": null_if_empty(variant.lexical_languages),
        "p_supplier": invoice.supplier if invoice is not None else None,
        "p_amount_min": invoice.amount_min if invoice is not None else None,
        "p_amount_max": invoice.amount_max if invoice is not None else None,
        "p_currency": invoice.currency if invoice is not None else None,
        "p_chunking_override": (
            dict(variant.chunking_profile_override) if variant.chunking_profile_override is not None else None
        ),
    }
    if date_range is not None and date_range.include_undated is True:
        args["p_include_undated"] = True
    args.update(scope_args(filters))
    if filters.effective_on:
        args["p_effective_on"] = filters.effective_on
    args.update(version_and_identifier_args(variant))
    args.update(access_rpc_args(access))
    if scan.dense_storage is not None:
        args["p_dense_storage"] = scan.dense_storage
    return args
