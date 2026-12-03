"""Plan 08.1-27, LIVE-27 step 1 (run=private-restore): free reads of the private bucket `eval-artifacts` of the medical
project under the prefix `medical/phase-08.1/` (R0-11 case (a); no step of an experiment label).

  python3 -I restore_review_inputs.py list <prefix> <ops-log.md>
  python3 -I restore_review_inputs.py get <object path> <out dir> <ops-log.md> [--expect <sha256>]

`list` reads one folder level after another below the prefix and prints object paths, sizes and counts; `get` downloads
one object into the out dir (a git-ignored private path) and prints its sha256. Each read is one line of the plan's
operations log: a listing as a bullet line, a download as a table row `| <UTC time> | GET | <object path> | <sha256> |
<HTTP status> |`. Reads only: nothing is written to the bucket or the database. Refuses any Supabase host other than the
medical project and any path outside the prefix. Prints paths, sizes, counts and hashes only; never a key or a text.
"""
import datetime, hashlib, json, os, sys, urllib.error, urllib.parse, urllib.request

MEDICAL_REF = "fsgaeysipkukqoocgzbx"
FORBIDDEN = {"ppvywaxrycaxrtrrditl"}
BUCKET = "eval-artifacts"
PREFIX = "medical/phase-08.1/"


def utc_now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def target():
    url, key = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", ""), os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    ref = (urllib.parse.urlparse(url).hostname or "").split(".")[0]
    if ref != MEDICAL_REF or ref in FORBIDDEN or not key:
        sys.exit("refusing: target is not the medical project, or the key is missing")
    return url.rstrip("/"), key


def inside(path):
    if not path.startswith(PREFIX) or ".." in path.split("/"):
        sys.exit("refusing: path outside the prefix " + PREFIX)
    return path


def request(url, key, body=None):
    headers = {"Authorization": "Bearer " + key, "apikey": key}
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, headers=headers, method="POST" if body is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as err:
        return err.code, b""


def cmd_list(prefix, ops):
    base, key = target()
    prefix = inside(prefix.rstrip("/") + "/")
    folders, objects = [prefix], []
    with open(ops, "a", encoding="utf-8") as log:
        while folders:
            folder = folders.pop(0)
            offset = 0
            while True:
                status, raw = request(f"{base}/storage/v1/object/list/{BUCKET}", key,
                                      {"prefix": folder, "limit": 1000, "offset": offset, "sortBy": {"column": "name", "order": "asc"}})
                log.write(f"- {utc_now()}: listing of the bucket prefix {BUCKET}/{folder} (read call, nothing written), status {status}\n")
                if status != 200:
                    sys.exit(f"listing refused: status {status}")
                rows = json.loads(raw)
                for row in rows:
                    name = folder + row["name"]
                    if row.get("id") is None:
                        folders.append(name + "/")
                    else:
                        objects.append((name, (row.get("metadata") or {}).get("size")))
                if len(rows) < 1000:
                    break
                offset += 1000
    for name, size in sorted(objects):
        print(f"{name}\t{size}")
    print(f"objects={len(objects)}")


def cmd_get(path, out_dir, ops, expect=None):
    base, key = target()
    path = inside(path)
    status, raw = request(f"{base}/storage/v1/object/{BUCKET}/{urllib.parse.quote(path)}", key)
    digest = hashlib.sha256(raw).hexdigest() if status == 200 else "0" * 64
    with open(ops, "a", encoding="utf-8") as log:
        log.write(f"| {utc_now()} | GET | {BUCKET}/{path} | {digest} | {status} |\n")
    if status != 200:
        sys.exit(f"download refused: status {status}")
    os.makedirs(out_dir, mode=0o700, exist_ok=True)
    dest = os.path.join(out_dir, path[len(PREFIX):])
    os.makedirs(os.path.dirname(dest), mode=0o700, exist_ok=True)
    with open(dest + ".tmp", "wb") as fh:
        fh.write(raw)
    os.replace(dest + ".tmp", dest)
    match = "" if expect is None else (" matches" if digest == expect else " DIFFERS")
    print(f"{path} bytes={len(raw)} sha256={digest}{match}")
    if expect is not None and digest != expect:
        sys.exit(1)


def main(argv):
    if len(argv) == 3 and argv[0] == "list":
        cmd_list(argv[1], argv[2])
    elif len(argv) in (4, 6) and argv[0] == "get":
        expect = None
        if len(argv) == 6:
            if argv[4] != "--expect":
                sys.exit(__doc__)
            expect = argv[5]
        cmd_get(argv[1], argv[2], argv[3], expect)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
