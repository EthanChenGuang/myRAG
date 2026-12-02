"""Document-level fine-tune split (D-10). There is no pair-level split: a pair takes its positive chunk's document's split.
Documents that share content, in any tenant, share the strictest split of the group (M9)."""
import hashlib
from collections.abc import Sequence

from rag_sidecar.contracts.finetune import (
    FINETUNE_SPLIT_RULE,
    ExportedChunk,
    FinetuneSplit,
)

FT_SPLIT_RULE = FINETUNE_SPLIT_RULE


def split_bucket(tenant_key: str, split_key: str) -> int:
    return int(hashlib.sha256(f"{tenant_key}:{split_key}".encode()).hexdigest()[:8], 16) % 100


def assign_document_split(
    tenant_key: str, document_id: str, content_hash: str | None = None, *, forced_test: bool = False
) -> FinetuneSplit:
    """<80 train, 80-89 dev, 90-99 test on sha256(tenant_key:split_key); split_key is the content hash when present (so
    duplicate documents share a split), else the document id. A document holding golden test evidence is forced to test (D-09)."""
    if forced_test:
        return "test"
    bucket = split_bucket(tenant_key, content_hash or document_id)
    if bucket < 80:
        return "train"
    if bucket < 90:
        return "dev"
    return "test"


_SPLIT_RANK = {"train": 0, "dev": 1, "test": 2}


def unify_duplicate_splits(chunks: Sequence[ExportedChunk]) -> tuple[list[ExportedChunk], int]:
    """M9: documents that share a chunk content hash or a document content hash, in any tenant, form one group, and every
    chunk of the group takes the group's strictest split (test > dev > train), so a forced-test document's copies are test
    too. Returns the chunks in their order and the number of documents whose split changed."""
    parent: dict[tuple[str, str], tuple[str, str]] = {}

    def find(key: tuple[str, str]) -> tuple[str, str]:
        parent.setdefault(key, key)
        while parent[key] != key:
            parent[key] = parent[parent[key]]
            key = parent[key]
        return key

    first_by_hash: dict[tuple[str, str], tuple[str, str]] = {}
    for chunk in chunks:
        doc = (chunk.tenant_key, chunk.document_id)
        find(doc)
        for hash_key in (("chunk", chunk.content_hash), ("document", chunk.document_content_hash)):
            if hash_key[1] is None:
                continue
            other = first_by_hash.setdefault(hash_key, doc)
            root_a, root_b = find(doc), find(other)
            if root_a != root_b:
                parent[max(root_a, root_b)] = min(root_a, root_b)

    strictest: dict[tuple[str, str], FinetuneSplit] = {}
    for chunk in chunks:
        root = find((chunk.tenant_key, chunk.document_id))
        strictest[root] = max(strictest.get(root, "train"), chunk.split, key=_SPLIT_RANK.__getitem__)

    moved: set[tuple[str, str]] = set()
    out: list[ExportedChunk] = []
    for chunk in chunks:
        doc = (chunk.tenant_key, chunk.document_id)
        target = strictest[find(doc)]
        if chunk.split != target:
            moved.add(doc)
            chunk = chunk.model_copy(update={"split": target})
        out.append(chunk)
    return out, len(moved)
