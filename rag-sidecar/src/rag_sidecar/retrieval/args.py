"""The hybrid_search_chunks argument object, mirroring buildRpcArgs in src/lib/rag/backend/pgvector.ts key for key and in order."""

from __future__ import annotations

from typing import Any

from rag_sidecar.retrieval.models import AccessFilter, DenseScan, VariantSearch


class UnsupportedArgumentError(ValueError):
    """The request needs an argument this stage does not build yet; nothing is sent (fail closed)."""

    def __init__(self, code: str) -> None:
        super().__init__(f"unsupported retrieval argument: {code}")
        self.code = code


def _null_if_empty(values: list[str] | None) -> list[str] | None:
    if not values:
        return None
    return list(values)


def _refuse_conditional(variant: VariantSearch, access: AccessFilter) -> None:
    filters = variant.filters
    if filters.date_range is not None and filters.date_range.include_undated is True:
        raise UnsupportedArgumentError("include_undated")
    if filters.scopes:
        raise UnsupportedArgumentError("scopes")
    if filters.effective_on:
        raise UnsupportedArgumentError("effective_on")
    if variant.version_scope is not None and variant.version_scope != "current":
        raise UnsupportedArgumentError("version_scope")
    if variant.identifiers_norm is not None:
        raise UnsupportedArgumentError("identifiers_norm")
    if access.mode != "off":
        raise UnsupportedArgumentError("access")


def build_hybrid_args(tenant_key: str, variant: VariantSearch, access: AccessFilter, scan: DenseScan) -> dict[str, Any]:
    _refuse_conditional(variant, access)
    filters = variant.filters
    date_range = filters.date_range
    invoice = filters.invoice
    vector = variant.dense_vector
    return {
        "p_tenant_key": tenant_key,
        "p_profile_id": variant.embedding_profile_id,
        "p_query_embedding": vector,
        "p_lexical_tokens": list(variant.lexical_tokens),
        "p_dense_limit": variant.dense_limit if vector else 0,
        "p_lexical_limit": variant.lexical_limit,
        "p_date_from": date_range.from_ if date_range is not None else None,
        "p_date_to": date_range.to if date_range is not None else None,
        "p_sources": _null_if_empty(filters.sources),
        "p_document_ids": _null_if_empty(filters.document_ids),
        "p_doc_types": _null_if_empty(filters.doc_types),
        "p_languages": _null_if_empty(filters.languages),
        "p_iterative_scan": scan.iterative_scan,
        "p_exact_scan_cutoff": scan.exact_scan_cutoff,
        "p_lexical_languages": _null_if_empty(variant.lexical_languages),
        "p_supplier": invoice.supplier if invoice is not None else None,
        "p_amount_min": invoice.amount_min if invoice is not None else None,
        "p_amount_max": invoice.amount_max if invoice is not None else None,
        "p_currency": invoice.currency if invoice is not None else None,
        "p_chunking_override": (
            dict(variant.chunking_profile_override) if variant.chunking_profile_override is not None else None
        ),
    }
