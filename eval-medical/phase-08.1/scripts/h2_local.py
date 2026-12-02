"""H2 route (a), local work after MEMORY step 4 (no step, no call): rerank the default pool's first 50 chunks with
an open cross-encoder on weights downloaded by step 4 (row E8). Nothing is sent anywhere.

Step 4 (owner-started download, row E8), into the private directory, for the chosen row only:
  <venv>/bin/python -I -c "from huggingface_hub import snapshot_download as s; print(s('BAAI/bge-reranker-v2-m3',
      local_dir='<private>/weights/bge-reranker-v2-m3', allow_patterns=['*.json','*.safetensors','*.model','*.txt']))"

Local rerank:
  HF_HUB_OFFLINE=1 nice -n 19 <venv>/bin/python -I h2_local.py --weights <dir> --pools <pools.json> --chunks <export>
      --golden <golden> --out <run file> [--threads 2] [--max-length 512] [--batch 16] [--limit-items N]

Resumes: items already in --out are skipped. --limit-items times a first slice (for the time estimate).
Prints counts and seconds only.
"""
import argparse, json, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mem_common as mc


def main():
    ap = argparse.ArgumentParser()
    for n in ("--weights", "--pools", "--chunks", "--golden", "--out"):
        ap.add_argument(n, required=True)
    ap.add_argument("--threads", type=int, default=2); ap.add_argument("--max-length", type=int, default=512)
    ap.add_argument("--batch", type=int, default=16); ap.add_argument("--depth", type=int, default=50)
    ap.add_argument("--limit-items", type=int, default=0)
    a = ap.parse_args()
    import torch
    from sentence_transformers import CrossEncoder
    torch.set_num_threads(a.threads)
    model = CrossEncoder(a.weights, max_length=a.max_length, device="cpu", trust_remote_code=False)
    pools = json.load(open(a.pools))
    chunks = mc.load_chunks(a.chunks, with_embedding=False)
    if pools["export_sha256"] != mc.file_sha256(a.chunks):
        sys.exit("refused: the pools were built on another export")
    text = dict(zip(chunks["ids"], chunks["texts"]))
    items = mc.load_items(a.golden)
    done = {json.loads(l)["item"] for l in open(a.out)} if os.path.exists(a.out) else set()
    t0, n = time.perf_counter(), 0
    with open(a.out, "a", encoding="utf-8") as f:
        for j, it in enumerate(items):
            if a.limit_items and n >= a.limit_items:
                break
            if it["id"] in done:
                continue
            ids = pools["pools"]["default"][j][:a.depth]
            t1 = time.perf_counter()
            scores = model.predict([(it["question"], text[c]) for c in ids], batch_size=a.batch, show_progress_bar=False)
            order = sorted(range(len(ids)), key=lambda k: -float(scores[k]))
            f.write(json.dumps({"item": it["id"], "ids": [ids[k] for k in order],
                                "scores": [round(float(scores[k]), 6) for k in order],
                                "ms": round((time.perf_counter() - t1) * 1000, 1)}) + "\n")
            f.flush(); n += 1
    dt = time.perf_counter() - t0
    print(f"items reranked={n} seconds={dt:.0f} per item={dt / max(n, 1):.1f} s; all 266 at this rate about {dt / max(n, 1) * 266 / 3600:.1f} h")


if __name__ == "__main__":
    main()
