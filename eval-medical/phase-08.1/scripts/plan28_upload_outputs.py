"""Pack draft/*.json(l) and scripts/*.py and PUT them to the owner's write slots; prints hashes only, never a URL."""
import os, sys, json, tarfile, hashlib, subprocess, pathlib
V = pathlib.Path(sys.argv[1]); tag = sys.argv[2]; CHUNK = 45 * 1024 * 1024
slots = os.environ["FT081_UPLOAD_URLS"].split(); D = V / "draft"
tar = V / "upload.tar"
with tarfile.open(tar, "w") as t:
    for p in sorted(D.glob("*")):
        if p.is_file() and p.suffix in (".jsonl", ".json"): t.add(p, arcname=f"draft/{p.name}")
    for p in sorted((V / "scripts").glob("*.py")): t.add(p, arcname=f"scripts/{p.name}")
data = tar.read_bytes(); parts = [data[i:i + CHUNK] for i in range(0, len(data), CHUNK)]
rows = []
for i, part in enumerate(parts):
    pf = V / f"upload.part{i:02d}"; pf.write_bytes(part)
    r = subprocess.run(["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", "-X", "PUT", "-H", "Content-Type: application/octet-stream",
                        "-H", "x-upsert: true", "--data-binary", f"@{pf}", slots[i]], capture_output=True, text=True)
    if r.stdout.strip() != "200": sys.exit(f"stop: upload of part {i} answered {r.stdout.strip()}")
    rows.append({"slot": f"slot{i+1:02d}.bin", "sha256": hashlib.sha256(part).hexdigest(), "bytes": len(part)})
rec = {"after": tag, "tar_sha256": hashlib.sha256(data).hexdigest(), "parts": rows}
open(D / "uploads.jsonl", "a").write(json.dumps(rec) + "\n")
print(json.dumps(rec))
