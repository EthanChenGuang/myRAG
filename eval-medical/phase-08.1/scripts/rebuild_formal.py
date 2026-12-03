"""Plan 08.1-27, amendment paragraph 41, XREV-V step 6 (run=rebuild-filter-read): the formal export of MEMORY step 9
rebuilt from today's export by its documents. Sends nothing to a third party.

  python3 -I rebuild_formal.py docs <out.json> <ops-log.md>
      GET only: the eval tenant's current, ready documents (id, file_sha256, created_at), keyset pages of 1000, one
      table row of the operations log per page. Refuses any Supabase host other than the medical project.
  python3 -I rebuild_formal.py filter --export <today's export.jsonl> --first <chunks.v1.jsonl> \
      --manifest <backfill-manifest.v2-addition.jsonl> --uploads <operations-08.1-06.md> \
      --not-ready <06-benchmark.md> --docs <docs.json> \
      --out <formal.jsonl> --expect <sha256>
      Local, no call. The document set is the document ids of the first export together with the ids of the current,
      ready documents whose file_sha256 is that of an addition-manifest row whose file is not among the files of the
      not-ready table of 06-benchmark.md (task 3). A manifest row names its file by path only; the file's sha256 is
      the one of its upload row in operations-08.1-06.md. The lines of today's export whose document id is in the set are
      written byte for byte, in their order. Exit 0 only when the result hashes to --expect.

Prints counts, ids and hashes only; never a text or a key.
"""
import datetime, hashlib, json, os, re, sys, urllib.parse, urllib.request

MEDICAL_REF = "fsgaeysipkukqoocgzbx"
FORBIDDEN = {"ppvywaxrycaxrtrrditl"}
EVAL_ORG = "83d6f698-2623-49e5-9188-ad3326198cfa"
PAGE = 1000
FILE_ROW = re.compile(r"^\| (\d{6}_[A-Za-z0-9]+\.pdf) \|")


def utc_now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def cmd_docs(out, ops):
    url, key = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", ""), os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    ref = (urllib.parse.urlparse(url).hostname or "").split(".")[0]
    if ref != MEDICAL_REF or ref in FORBIDDEN or not key:
        sys.exit("refusing: target is not the medical project, or the key is missing")
    rows, last, page = [], None, 0
    with open(ops, "a", encoding="utf-8") as log:
        while True:
            q = {"select": "id,file_sha256,created_at", "organization_id": "eq." + EVAL_ORG, "is_current": "eq.true",
                 "status": "eq.ready", "order": "id.asc", "limit": str(PAGE)}
            if last:
                q["id"] = "gt." + last
            req = urllib.request.Request(url.rstrip("/") + "/rest/v1/documents?" + urllib.parse.urlencode(q),
                                         headers={"apikey": key, "Authorization": "Bearer " + key}, method="GET")
            got = json.load(urllib.request.urlopen(req, timeout=120))
            page += 1
            log.write(f"| {utc_now()} | GET | rest/v1/documents (eval tenant, current ready documents: id, file sha256, created at; keyset page {page}) | read | rows {len(got)} |\n")
            log.flush()
            rows += got
            if len(got) < PAGE:
                break
            last = got[-1]["id"]
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(rows, fh, sort_keys=True)
    print(f"documents: rows={len(rows)} pages={page}")


UPLOAD_ROW = re.compile(r"^\| [^|]+ \| POST \| eval-artifacts/medical/phase-08\.1/benchmark/addition/docs/([^ |/]+) \| ([0-9a-f]{64}) \| 2\d\d \|")


def manifest_rows(path, uploads):
    """(file name, file sha256) per addition-manifest row. The rows carry the path and no hash; the file's sha256 is
    the one of its upload row in operations-08.1-06.md (the hash the re-import of 2026-12-02 checked each PDF against)."""
    sha_of = {}
    for line in open(uploads, encoding="utf-8"):
        m = UPLOAD_ROW.match(line)
        if m:
            sha_of[m.group(1)] = m.group(2)
    out = []
    for line in open(path, encoding="utf-8"):
        if not line.strip():
            continue
        r = json.loads(line)
        name = os.path.basename(r.get("path") or "")
        if name not in sha_of:
            sys.exit("manifest row whose file has no upload row")
        out.append((name, sha_of[name]))
    return out


def not_ready_files(path):
    names, inside = [], False
    for line in open(path, encoding="utf-8"):
        if line.startswith("| File | Class in e3a63ed2 |"):
            inside = True
            continue
        if inside:
            m = FILE_ROW.match(line)
            if m:
                names.append(m.group(1))
            elif not line.startswith("|---"):
                if names:
                    break
    return names


def cmd_filter(argv):
    import argparse
    ap = argparse.ArgumentParser()
    for name in ("--export", "--first", "--manifest", "--uploads", "--not-ready", "--docs", "--out", "--expect"):
        ap.add_argument(name, required=True)
    a = ap.parse_args(argv)
    first_docs = set()
    first_chunks = 0
    for line in open(a.first, encoding="utf-8"):
        first_docs.add(json.loads(line)["document_id"]); first_chunks += 1
    rows = manifest_rows(a.manifest, a.uploads)
    nr = set(not_ready_files(a.not_ready))
    names = {n for n, _ in rows}
    ready_sha = {s for n, s in rows if n not in nr}
    retried_sha = {s: n for n, s in rows if n in nr}
    docs = json.load(open(a.docs, encoding="utf-8"))
    added = {d["id"] for d in docs if d.get("file_sha256") in ready_sha}
    retried = {d["id"]: retried_sha[d["file_sha256"]] for d in docs if d.get("file_sha256") in retried_sha}
    keep = first_docs | added
    current = {d["id"] for d in docs}
    print(f"first export: documents={len(first_docs)} chunks={first_chunks} (all current and ready: {'yes' if first_docs <= current else 'no'})")
    print(f"addition manifest: rows={len(rows)} not-ready table files={len(nr)} (all in the manifest: {'yes' if nr <= names else 'no'}) "
          f"ready rows={len(ready_sha)} documents found={len(added)}")
    print(f"documents kept={len(keep)}; current ready documents={len(docs)}; left out={len(current - keep)}; "
          f"left out from the not-ready table={len(retried)}; left out otherwise={len(current - keep - set(retried))}")
    kept_chunks, left_chunks, left_by_doc = 0, 0, {}
    digest = hashlib.sha256()
    tmp = a.out + ".tmp"
    with open(a.export, "rb") as src, open(tmp, "wb") as dst:
        for raw in src:
            doc = json.loads(raw)["document_id"]
            if doc in keep:
                dst.write(raw); digest.update(raw); kept_chunks += 1
            else:
                left_chunks += 1; left_by_doc[doc] = left_by_doc.get(doc, 0) + 1
    os.replace(tmp, a.out)
    h = digest.hexdigest()
    created = {d["id"]: d.get("created_at") or "" for d in docs}
    early = [d for d in retried if created[d] < "2026-12-02T12:00"]
    print(f"chunks kept={kept_chunks} left out={left_chunks} (of documents from the not-ready table: "
          f"{sum(left_by_doc.get(d, 0) for d in retried)})")
    print(f"left-out documents created before 2026-12-02T12:00Z: {len(early)} "
          f"({', '.join(f'{d} {retried[d]} chunks={left_by_doc.get(d, 0)}' for d in sorted(early))})")
    listed = ", ".join(retried.get(d, "?") + "=" + d for d in sorted(current - keep, key=lambda x: retried.get(x, x)))
    print(f"left-out documents: {listed}")
    print(f"rebuilt export: chunks={kept_chunks} sha256 {h} {'equal' if h == a.expect else 'DIFFERENT'}")
    if h != a.expect:
        sys.exit(1)


def main(argv):
    if len(argv) == 3 and argv[0] == "docs":
        cmd_docs(argv[1], argv[2])
    elif argv and argv[0] == "filter":
        cmd_filter(argv[1:])
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
