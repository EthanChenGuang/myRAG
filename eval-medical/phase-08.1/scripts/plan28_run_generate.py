"""Generation runner: the draft tool per batch, with the client from --eval-anthropic-key's route, wrapped only to sum
the provider's reported usage. After each batch the outputs are packed and uploaded to the owner's write slots;
a failed upload stops the run. Prints counts, dollars and hashes only; never prints a URL."""
import io, json, os, sys, contextlib, pathlib, tarfile, hashlib, subprocess
import rag_eval.draft.cli as cli
V = pathlib.Path(sys.argv[1]); cfg = sys.argv[2]; limit = float(sys.argv[3])
start = int(sys.argv[4]) if len(sys.argv) > 4 else 0; end = int(sys.argv[5]) if len(sys.argv) > 5 else 16
PIN, POUT, CHUNK = 2.00, 10.00, 45 * 1024 * 1024
slots = os.environ["FT081_UPLOAD_URLS"].split()
D = V / "draft"; D.mkdir(parents=True, exist_ok=True)
ledger = D / "usage.jsonl"; uplog = D / "uploads.jsonl"
spent = sum(json.loads(l)["usd"] for l in open(ledger)) if ledger.exists() else 0.0
def upload(tag):
    tar = V / "upload.tar"
    with tarfile.open(tar, "w") as t:
        for p in sorted(D.glob("*")):
            if p.is_file() and p.suffix in (".jsonl", ".json"): t.add(p, arcname=f"draft/{p.name}")
        for p in sorted((V / "scripts").glob("*.py")): t.add(p, arcname=f"scripts/{p.name}")
    data = tar.read_bytes(); parts = [data[i:i + CHUNK] for i in range(0, len(data), CHUNK)]
    if len(parts) > len(slots): raise SystemExit("stop: more parts than upload slots")
    rows = []
    for i, part in enumerate(parts):
        pf = V / f"upload.part{i:02d}"; pf.write_bytes(part)
        r = subprocess.run(["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", "-X", "PUT", "-H", "Content-Type: application/octet-stream",
                            "-H", "x-upsert: true", "--data-binary", f"@{pf}", slots[i]], capture_output=True, text=True)
        if r.stdout.strip() != "200": raise SystemExit(f"stop: upload of part {i} answered {r.stdout.strip()}")
        rows.append({"slot": f"slot{i+1:02d}.bin", "sha256": hashlib.sha256(part).hexdigest(), "bytes": len(part)})
    rec = {"after": tag, "tar_sha256": hashlib.sha256(data).hexdigest(), "parts": rows}
    with open(uplog, "a") as f: f.write(json.dumps(rec) + "\n")
    print(f"uploaded after {tag}: tar {rec['tar_sha256'][:16]} parts={len(rows)}")
base = cli._eval_key_claude_client()
class Msgs:
    def __init__(s, inner): s.inner = inner; s.calls = []
    def create(s, **kw):
        r = s.inner.create(**kw); u = r.usage
        s.calls.append((u.input_tokens, u.output_tokens, getattr(r, "model", ""), getattr(r, "stop_reason", ""))); return r
class Client:
    def __init__(s): s.messages = Msgs(base.messages)
counts = [36] * 7 + [35] * 9
for g in range(start, end):
    est = float(os.environ.get("GEN_BATCH_ESTIMATE", "0.80"))
    if spent + est > limit:
        print(f"stop before g{g:02d}: spent {spent:.2f} + estimate {est:.2f} > {limit:.2f}"); break
    c = Client(); buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = cli.main(["--source", f"dir:{V}/sources/g{g:02d}", "--out", f"{D}/new-items.jsonl", "--split-manifest", f"{D}/split-manifest.json",
                       "--n", str(counts[g]), "--no-ragas", "--config", cfg], claude_client=c)
    ti = sum(x[0] for x in c.messages.calls); to = sum(x[1] for x in c.messages.calls)
    usd = ti / 1e6 * PIN + to / 1e6 * POUT; spent += usd
    models = sorted({x[2] for x in c.messages.calls}); stops = sorted({x[3] for x in c.messages.calls})
    with open(ledger, "a") as f:
        f.write(json.dumps({"group": g, "rc": rc, "calls": len(c.messages.calls), "in": ti, "out": to, "usd": usd, "models": models, "stops": stops}) + "\n")
    out = [l for l in buf.getvalue().splitlines() if l.startswith(("drafted", "rejected", "written", "skipped", "  "))]
    print(f"g{g:02d} rc={rc} calls={len(c.messages.calls)} in={ti} out={to} usd={usd:.4f} total={spent:.4f} models={models} stops={stops} | " + " ; ".join(out), flush=True)
    upload(f"g{g:02d}")
    if rc != 0: print("stop: nonzero exit"); break
