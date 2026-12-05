"""Plan 11-06 task 3: freeze golden v1 (finance). Paths are arguments; no model and no retrieval result is read.

Inputs: the checked draft, its checks file (draft ids and types) and the machine-read file. Only items read `ok` are
candidates; a seeded trim (seed 42) over draft ids keeps the registered count per type, cell and half; ids are
`fn1-<type>-<cell>-m-<serial>-<salt>` with the smallest hex salt whose hash split equals the item's split.
"""
import argparse
import hashlib
import json
import os
import random
import sys
from pathlib import Path

from rag_sidecar.contracts.golden import GoldenItem
from rag_eval.golden_io import load_golden
from rag_eval.harness_runner import golden_for_splits
from rag_eval.split import assign_split

SEED = 42
LANGS = ('zh', 'en', 'it')
TYPE_ORDER = ('fl', 'tv', 'cv', 'xf', 'xt', 'n1', 'n2', 'n3', 'n4')
REGISTERED = {'fl': 15, 'tv': 30, 'cv': 15, 'xf': 18, 'xt': 18}
CELL_ORDER = ('zhzh', 'enen', 'itit', 'zhen', 'zhit', 'enzh', 'enit', 'itzh', 'iten', 'zh', 'en', 'it')


def sha_file(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def rows(path):
    with open(path, encoding='utf-8') as handle:
        return [json.loads(line) for line in handle if line.strip()]


def question_key(question):
    return hashlib.sha256(str(question).encode('utf-8')).hexdigest()[:16]


def refusal_counts():
    """20 per kind and half: 7, 7, 6 over zh, en, it; the language with 6 rotates over kinds and halves."""
    out, turn = {}, 0
    for kind in ('n1', 'n2', 'n3', 'n4'):
        for half in ('dev', 'test'):
            six = LANGS[turn % 3]
            for lang in LANGS:
                out[(kind, lang, half)] = 6 if lang == six else 7
            turn += 1
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--draft', required=True)
    p.add_argument('--draft-sha', required=True)
    p.add_argument('--checks', required=True)
    p.add_argument('--machine-read', required=True)
    p.add_argument('--machine-read-sha', required=True)
    p.add_argument('--out-dir', required=True)
    p.add_argument('--summary', required=True)
    a = p.parse_args()
    if sha_file(a.draft) != a.draft_sha or sha_file(a.machine_read) != a.machine_read_sha:
        sys.exit('refused: the draft or the machine-read file is not the recorded one')
    items = rows(a.draft)
    checks = {line['question_key']: line for line in rows(a.checks)}
    verdicts = {line['question_key']: line for line in rows(a.machine_read)}
    dropped = {}
    slices = {}
    for item in items:
        key = question_key(item['question'])
        line, read = checks[key], verdicts[key]
        if read['verdict'] != 'ok':
            reason = 'judged error' if read['verdict'] == 'error' else 'without a verdict'
            dropped[(line['type'], reason)] = dropped.get((line['type'], reason), 0) + 1
            continue
        slices.setdefault((line['type'], line['cell'], line['half']), []).append((line['draft_id'], item))
    rng = random.Random(SEED)
    keep_n = refusal_counts()
    kept = []
    for kind in TYPE_ORDER:
        for cell in CELL_ORDER:
            for half in ('dev', 'test'):
                cands = sorted(slices.get((kind, cell, half), []), key=lambda one: one[0])
                if not cands:
                    continue
                count = keep_n.get((kind, cell, half)) if kind.startswith('n') else REGISTERED[kind]
                if len(cands) > count:
                    chosen = sorted(rng.sample(cands, count), key=lambda one: one[0])
                    dropped[(kind, 'trimmed')] = dropped.get((kind, 'trimmed'), 0) + len(cands) - count
                else:
                    chosen = cands
                kept += [(kind, cell, half, draft_id, item) for draft_id, item in chosen]
    frozen = []
    for serial, (kind, cell, half, _draft_id, item) in enumerate(kept, 1):
        salt = 0
        while True:
            item_id = f'fn1-{kind}-{cell}-m-{serial:04d}-{salt:x}'
            if assign_split(item_id) == item['split']:
                break
            salt += 1
        data = dict(item, id=item_id, review_status='approved')
        model = GoldenItem.model_validate(data)
        frozen.append(model)
    out = Path(a.out_dir)
    (out / 'dev').mkdir(parents=True, exist_ok=True)
    (out / 'test').mkdir(parents=True, exist_ok=True)
    (out / 'kept').mkdir(parents=True, exist_ok=True)
    lines = [json.dumps(m.model_dump(mode='json'), ensure_ascii=False, sort_keys=True) for m in frozen]
    whole = out / 'golden-v1.jsonl'
    whole.write_text(''.join(line + '\n' for line in lines), encoding='utf-8')
    for half in ('dev', 'test'):
        part = [line for m, line in zip(frozen, lines) if m.split == half]
        (out / half / f'golden-v1.{half}.jsonl').write_text(''.join(line + '\n' for line in part), encoding='utf-8')
    loaded = load_golden(whole)
    kept_n = 0
    for half in ('dev', 'test'):
        target = golden_for_splits(whole, out / 'kept' / f'kept-{half}.jsonl', (half,))
        kept_n += len(load_golden(target))
    summary = {
        'items': len(loaded), 'kept_by_hash_split': kept_n,
        'dev': sum(1 for m in frozen if m.split == 'dev'), 'test': sum(1 for m in frozen if m.split == 'test'),
        'dropped': {f'{k}|{r}': n for (k, r), n in sorted(dropped.items())},
        'counts': {}, 'max_salt_hex_len': max(len(m.id.rsplit('-', 1)[1]) for m in frozen),
    }
    for kind, cell, half, _d, _i in kept:
        summary['counts'][f'{kind}|{cell}|{half}'] = summary['counts'].get(f'{kind}|{cell}|{half}', 0) + 1
    Path(a.summary).write_text(json.dumps(summary, indent=1, sort_keys=True), encoding='utf-8')
    print(f"frozen items: {summary['items']}; dev {summary['dev']}, test {summary['test']}; kept by hash split: {kept_n} of {summary['items']}")
    if kept_n != len(loaded):
        sys.exit('G3-7: FAIL (kept by hash split differs from the items written)')


if __name__ == '__main__':
    main()
