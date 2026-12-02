"""Plan 08.1-21, MEMORY step 9 (run=export-formal): copy of plan 08.1-08's export_chunks.v2.py whose only change is
that the runaway bound is an argument (the v1 bound, 25039 + one page, stops a v2 export). Origin: MEMORY step 1 (v2): read-only paged export of the eval tenant's current, ready chunks of current, ready documents.

v2 adds the chunk filters is_current = true and status = ready that every retrieval function applies (0930).

Run only after the owner started the step:  python3 -I export_chunks.py --owner-started <YYYY-MM-DD> <out.jsonl> <ops-log.md>
Reads (GET) only. Refuses any Supabase host other than the medical project. Prints counts and hashes only.
"""
import datetime, hashlib, json, os, sys, urllib.parse, urllib.request

MEDICAL_REF = "fsgaeysipkukqoocgzbx"
FORBIDDEN = {"ppvywaxrycaxrtrrditl"}
EVAL_ORG = "83d6f698-2623-49e5-9188-ad3326198cfa"
PAGE = 1000
EXPECTED_CHUNKS = 25039  # bound of the v1 export; overridden by --expect-max


def main(argv):
    global EXPECTED_CHUNKS
    if len(argv) != 6 or argv[0] != "--owner-started" or argv[2] != "--expect-max":
        sys.exit("usage: export_formal.py --owner-started <date> --expect-max <rows> <out.jsonl> <ops-log.md>")
    started, EXPECTED_CHUNKS, out, ops = argv[1], int(argv[3]), argv[4], argv[5]
    datetime.date.fromisoformat(started)
    url, key = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", ""), os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    ref = (urllib.parse.urlparse(url).hostname or "").split(".")[0]
    if ref != MEDICAL_REF or ref in FORBIDDEN or not key:
        sys.exit("refusing: target is not the medical project, or the key is missing")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    tmp, last, total, page, over = out + ".tmp", None, 0, 0, False
    with open(tmp, "w", encoding="utf-8") as fh, open(ops, "a", encoding="utf-8") as log:
        while True:
            q = {
                "select": "id,document_id,section_path,content,embedding,documents!inner(status,is_current)",
                "organization_id": "eq." + EVAL_ORG,
                "is_current": "eq.true",
                "status": "eq.ready",
                "documents.status": "eq.ready",
                "documents.is_current": "eq.true",
                "order": "id.asc",
                "limit": str(PAGE),
            }
            if last:
                q["id"] = "gt." + last
            req = urllib.request.Request(url + "/rest/v1/document_chunks?" + urllib.parse.urlencode(q),
                                         headers={"apikey": key, "Authorization": "Bearer " + key}, method="GET")
            rows = json.load(urllib.request.urlopen(req, timeout=120))
            page += 1
            now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            log.write(f"| {now} | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page {page}) | read | rows {len(rows)} |\n")
            log.flush()
            for r in rows:
                emb = r["embedding"]
                if isinstance(emb, str):
                    emb = json.loads(emb)
                fh.write(json.dumps({"id": r["id"], "document_id": r["document_id"], "section_path": r.get("section_path"),
                                     "text": r["content"], "embedding": emb}, ensure_ascii=False, sort_keys=True) + "\n")
            total += len(rows)
            if total > EXPECTED_CHUNKS + PAGE:
                over = True
                break
            if len(rows) < PAGE:
                break
            last = rows[-1]["id"]
    if over:
        os.remove(tmp)
        sys.exit(f"stopped: more than {EXPECTED_CHUNKS + PAGE} rows read after page {page}; nothing kept")
    os.replace(tmp, out)
    digest = hashlib.sha256(open(out, "rb").read()).hexdigest()
    print(f"export: chunks={total} sha256 {digest}")
    print(f"pages={page} inventory_chunks={EXPECTED_CHUNKS} {'equal' if total == EXPECTED_CHUNKS else 'DIFFERENT'}")


if __name__ == "__main__":
    main(sys.argv[1:])
