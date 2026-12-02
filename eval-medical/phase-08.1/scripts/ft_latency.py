"""Local latency of the tuned model (paragraph 35, `screen latency FT: local p50 <n> ms p95 <n> ms calls=<n> (no endpoint)`).
No call, no step: the model directory is the session's own and no text leaves it.
Method (the same as step 12): 5 warm-up encodings that are not counted, then one encoding per answerable question
of the selection population, one question per call, sequential, each timed; p50 and p95 by nearest rank, whole ms.
Run when the CPU is otherwise idle (not beside the encoding job), threads fixed and printed.
  HF_HUB_OFFLINE=1 python3 -I ft_latency.py --model <ft-model/model> --golden <golden> [--threads 4] --out <json>
"""
import argparse, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mem_common as mc

ap = argparse.ArgumentParser()
ap.add_argument("--model", required=True); ap.add_argument("--golden", required=True)
ap.add_argument("--threads", type=int, default=4); ap.add_argument("--out", required=True)
a = ap.parse_args()
import torch
from transformers import AutoModel, AutoTokenizer
torch.set_num_threads(a.threads)
if not os.path.isfile(os.path.join(a.model, "model.safetensors")):
    sys.exit("refused: no safetensors weights")
tok = AutoTokenizer.from_pretrained(a.model, trust_remote_code=False, local_files_only=True, use_fast=True)
model = AutoModel.from_pretrained(a.model, trust_remote_code=False, local_files_only=True, use_safetensors=True,
                                  torch_dtype=torch.float32, add_pooling_layer=False).eval()


@torch.inference_mode()
def encode(text):
    b = tok([text], padding=True, truncation=True, max_length=512, return_tensors="pt")
    return torch.nn.functional.normalize(model(**b).last_hidden_state[:, 0], p=2, dim=1)


qs = [i["question"] for i in mc.load_items(a.golden)]
ms = []
for n, q in enumerate(qs[:5] + qs):
    t = time.perf_counter()
    encode(q)
    if n >= 5:
        ms.append((time.perf_counter() - t) * 1000)
json.dump({"threads": a.threads, "ms": ms}, open(a.out, "w"))
print(f"screen latency FT: local p50 {round(mc.nearest_rank(ms, 50))} ms p95 {round(mc.nearest_rank(ms, 95))} ms calls={len(ms)} (no endpoint); threads={a.threads}")
