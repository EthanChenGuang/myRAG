"""MEMORY step 3, second read: the eval tenant's document table (id, filename, status, is_current), read-only.
Refuses any Supabase host other than the medical project. Prints counts and a hash only."""
import datetime, hashlib, json, os, sys, urllib.parse, urllib.request
MEDICAL_REF = "fsgaeysipkukqoocgzbx"; FORBIDDEN = {"ppvywaxrycaxrtrrditl"}
EVAL_ORG = "83d6f698-2623-49e5-9188-ad3326198cfa"
out, ops = sys.argv[1], sys.argv[2]
url, key = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", ""), os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
ref = (urllib.parse.urlparse(url).hostname or "").split(".")[0]
if ref != MEDICAL_REF or ref in FORBIDDEN or not key:
    sys.exit("refusing: target is not the medical project, or the key is missing")
rows, offset = [], 0
with open(ops, "a", encoding="utf-8") as log:
    while True:
        q = {"select": "id,filename,status,is_current", "organization_id": "eq." + EVAL_ORG, "order": "id.asc", "limit": "1000", "offset": str(offset)}
        req = urllib.request.Request(url.rstrip("/") + "/rest/v1/documents?" + urllib.parse.urlencode(q),
                                     headers={"apikey": key, "Authorization": "Bearer " + key})
        page = json.load(urllib.request.urlopen(req, timeout=60))
        now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        log.write(f"| {now} | GET | rest/v1/documents select=id,filename,status,is_current org=eval offset={offset} | read | rows {len(page)} | ok |\n")
        rows += page
        if len(page) < 1000:
            break
        offset += 1000
json.dump(rows, open(out, "w"), indent=0)
print(f"documents rows={len(rows)} ready+current={sum(1 for r in rows if r['status']=='ready' and r['is_current'])} sha256 {hashlib.sha256(open(out,'rb').read()).hexdigest()}")
