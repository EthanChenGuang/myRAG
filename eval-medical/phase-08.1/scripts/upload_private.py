"""Plan 08.1-27, amendment paragraph 40: uploads of private evaluation files to the private bucket `eval-artifacts` of
the medical project under the prefix `medical/phase-08.1/`, by the upload rule of R0-11 (owner decision D-46).

  python3 -I upload_private.py put <local file> <object path> <ops-log.md>

The upload is a POST with `x-upsert: false`: it creates the object and never replaces one (an existing object answers
an error status and is left as it is). Each call, also a refused one, is one table row of the plan's operations log:
`| <UTC time> | POST | eval-artifacts/<object path> | <sha256 of the file> | <HTTP status> |`. Refuses any Supabase
host other than the medical project and any path outside the prefix. Prints paths, sizes, hashes and statuses only;
never a key or a text.
"""
import datetime, hashlib, os, re, sys, urllib.error, urllib.parse, urllib.request

MEDICAL_REF = "fsgaeysipkukqoocgzbx"
FORBIDDEN = {"ppvywaxrycaxrtrrditl"}
BUCKET = "eval-artifacts"
PREFIX = "medical/phase-08.1/"
PATH_FORM = re.compile(r"medical/phase-08\.1/[A-Za-z0-9][A-Za-z0-9._-]*(?:/[A-Za-z0-9][A-Za-z0-9._-]*)*\Z")


def utc_now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def target():
    url, key = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", ""), os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    ref = (urllib.parse.urlparse(url).hostname or "").split(".")[0]
    if ref != MEDICAL_REF or ref in FORBIDDEN or not key:
        sys.exit("refusing: target is not the medical project, or the key is missing")
    return url.rstrip("/"), key


def cmd_put(local, path, ops):
    if not PATH_FORM.match(path) or ".." in path.split("/"):
        sys.exit("refusing: path outside the prefix " + PREFIX + " or with a character outside letters, digits, '.', '_', '-', '/'")
    base, key = target()
    raw = open(local, "rb").read()
    digest = hashlib.sha256(raw).hexdigest()
    req = urllib.request.Request(f"{base}/storage/v1/object/{BUCKET}/{urllib.parse.quote(path)}", data=raw, method="POST",
                                 headers={"Authorization": "Bearer " + key, "apikey": key, "x-upsert": "false",
                                          "Content-Type": "application/octet-stream"})
    try:
        with urllib.request.urlopen(req, timeout=600) as resp:
            status = resp.status
    except urllib.error.HTTPError as err:
        status = err.code
    with open(ops, "a", encoding="utf-8") as log:
        log.write(f"| {utc_now()} | POST | {BUCKET}/{path} | {digest} | {status} |\n")
    print(f"{path} bytes={len(raw)} sha256={digest} status={status}")
    if not 200 <= status < 300:
        sys.exit(1)


def main(argv):
    if len(argv) == 4 and argv[0] == "put":
        cmd_put(argv[1], argv[2], argv[3])
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
