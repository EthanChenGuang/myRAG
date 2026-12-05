"""Plan 10-06 golden v1 driver (scratch, not part of the repository).

Subcommands: draft, checks, spotcheck, redraft. Run from the repository root.
Paid subcommands (draft, spotcheck, redraft) refuse to start unless the preflight file of step OS-06-1 ends with
`ok preflight`; they write the starting commit before the first call, one usage line per unit per call
(reported_by response, no price) and refuse a call that could cross the budget.
`checks` is local: no network call.

Route (owner's choice, route B, 2026-12-04): the Anthropic Messages API called directly (row E-06) with the evaluation key
MYRAG_EVAL_ANTHROPIC_KEY, resolved by the repository's own `resolve_anthropic_key` (refuses while the key is missing, an
Anthropic key variable is set or ANTHROPIC_BASE_URL names another address). Drafting model and spot-check model are constants below. Every item is validated with the contract's own
model (`GoldenItem`), which needs the eval environment: the script re-executes itself with eval/.venv/bin/python.
"""
import argparse
import csv
import datetime as dt
import hashlib
import json
import math
import os
import random
import re
import ssl
import threading
from concurrent.futures import ThreadPoolExecutor
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = os.getcwd()
VENV_PY = os.path.join(ROOT, 'eval', '.venv', 'bin', 'python')
if os.environ.get('GOLDEN_DRAFT_REEXEC') != '1' and os.path.realpath(sys.executable) != os.path.realpath(VENV_PY):
    if not os.path.isfile(VENV_PY):
        sys.exit('eval/.venv is missing: run `uv sync --locked --all-extras` in eval/ first (installs from the lockfile)')
    env = dict(os.environ, GOLDEN_DRAFT_REEXEC='1')
    os.execve(VENV_PY, [VENV_PY, '-I', os.path.abspath(__file__)] + sys.argv[1:], env)

from rag_sidecar.contracts.golden import GoldenItem  # noqa: E402

STEP = 'OS-06-1'
CORPUS = 'eval/golden/private/legal/corpus'
OUT = os.environ.get('GOLDEN_DRAFT_OUT', 'eval/golden/private/legal/golden')
PREFLIGHT = 'eval/golden/private/legal/preflight/preflight-OS-06-1.txt'
PRICES = 'eval/reports/phase-10-live/prices-10-06.md'
PROVIDER = 'Anthropic'
DRAFT_MODEL = 'claude-sonnet-5-5'
CHECK_MODEL = 'claude-opus-5-5'
URL = 'https://api.anthropic.com/v1/messages'
FAKE = os.environ.get('GOLDEN_DRAFT_FAKE') == '1'
SEED = 20261128
WORKERS = 6
CAP = 15.00
MAX_UNIT_CHARS = 6000
MAX_OUT = {'draft': 1200, 'check': 2000}

# Targets per half (GOLDEN-SET.md section 3 and 4: totals split evenly between DEV and TEST).
TARGETS = {'rule_lookup': 60, 'norm_reference': 30, 'multi_unit': 30, 'point_in_time': 30, 'definition': 30,
           'decision': 30, 'paraphrase': 30, 'n1': 15, 'n2': 15, 'n3': 15, 'n4': 15}
SURPLUS = {t: math.ceil(n * 1.15) for t, n in TARGETS.items()}
CATEGORY = {'rule_lookup': 'general', 'norm_reference': 'exact_term', 'multi_unit': 'compound',
            'point_in_time': 'version_compare', 'definition': 'glossary', 'decision': 'general',
            'paraphrase': 'colloquial'}
SHORT = {'rule_lookup': 'rl', 'norm_reference': 'nr', 'multi_unit': 'mu', 'point_in_time': 'pt', 'definition': 'df',
         'decision': 'dc', 'paraphrase': 'pp', 'n1': 'n1', 'n2': 'n2', 'n3': 'n3', 'n4': 'n4'}
TYPES = list(TARGETS)
REFUSALS = ('n1', 'n2', 'n3', 'n4')
HALVES = ('dev', 'test')
ORDINALS = r'(?:(?:un|duo|ter|quater|quinquies|sexies|septies|octies|novies)?decies|vicies[a-z]*|tricies[a-z]*|bis|ter|quater|quinquies|sexies|septies|octies|novies|nonies)'
ART_RE = re.compile(r'^(?:Art\.|Articolo)\s*(\d+)(?:[\s.-]*(' + ORDINALS + r')\b)?', re.I)
DEF_RE = re.compile(r"\b(si intende|si intendono|s'intende|s'intendono|definizion[ei]|si definisce|ai fini del presente)", re.I)
N4_TOPICS = ['astronomia', 'geografia fisica', 'botanica', 'storia dell\'arte', 'chimica', 'zoologia', 'musica classica',
             'meteorologia', 'geologia', 'informatica di base', 'sport olimpici', 'letteratura antica', 'ottica',
             'oceanografia', 'architettura medievale', 'matematica elementare', 'cucina regionale', 'ornitologia']
CITE_STYLES = ['s1', 's2', 's3', 's4', 's5']


# ---------- corpus ----------

def load_manifest():
    with open(os.path.join(CORPUS, 'manifest.csv'), encoding='utf-8') as handle:
        return list(csv.DictReader(handle))


def load_meta(group):
    path = os.path.join(CORPUS, 'meta', group + '.json')
    if not os.path.isfile(path):
        return {}
    with open(path, encoding='utf-8') as handle:
        return json.load(handle)


_UNITS = {}


def units(md_path):
    """Units of one Markdown file: (heading text, body) for every heading below the title; body runs to the next heading."""
    if md_path in _UNITS:
        return _UNITS[md_path]
    with open(os.path.join(CORPUS, md_path), encoding='utf-8') as handle:
        lines = handle.read().split('\n')
    out, head, body = [], None, []
    for line in lines:
        match = re.match(r'^(#{2,6}) (.+?)\s*$', line)
        if match:
            if head is not None:
                out.append((head, '\n'.join(body).strip()))
            head, body = match.group(2), []
        elif head is not None:
            body.append(line)
    if head is not None:
        out.append((head, '\n'.join(body).strip()))
    _UNITS[md_path] = out
    return out


def unit_text(md_path, section):
    for head, body in units(md_path):
        if head == section:
            return body
    return None


def article_key(head):
    match = ART_RE.match(head)
    if not match:
        return None
    return (match.group(1) + ('-' + match.group(2).lower() if match.group(2) else ''))


def doc_name(row):
    """The document name the backfill gives a file: the last path segment of its source key (inventory.ts baseName)."""
    return row['source_key'].split('/')[-1]


class Corpus:
    def __init__(self):
        self.rows = load_manifest()
        self.by_group = {}
        for row in self.rows:
            self.by_group.setdefault(row['group_id'], []).append(row)
        for group in self.by_group.values():
            group.sort(key=lambda r: int(r['version_rank'] or 0))
        self.meta = {g: load_meta(g) for g in self.by_group}

    def current(self, group):
        return self.by_group[group][-1]

    def groups(self, split, tiers):
        return sorted(g for g, rows in self.by_group.items() if rows[-1]['split'] == split and rows[-1]['tier'] in tiers)

    def split_of_md(self, md_path):
        for row in self.rows:
            if row['md_path'] == md_path:
                return row['split'], row['group_id']
        return None, None

    def citation(self, group):
        meta = self.meta.get(group) or {}
        cites = meta.get('short_citations') or []
        if isinstance(cites, str):
            cites = re.findall(r"'([^']+)'", cites)
        title = meta.get('title') or self.current(group)['source_key']
        return (cites[0] if cites else title), title


# ---------- money ----------

def prices():
    table = {}
    pattern = re.compile(r'^price (E-[0-9]+) (\S+) (\S+) (\S+): ([0-9][0-9.eE+-]*)\s*$', re.M)
    with open(PRICES, encoding='utf-8') as handle:
        for _row, provider, model, unit, usd in pattern.findall(handle.read()):
            table[(provider, model, unit)] = float(usd)
    return table


def usage_path():
    return os.path.join(OUT, 'usage.jsonl')


def spent():
    table, total = prices(), 0.0
    if os.path.isfile(usage_path()):
        with open(usage_path(), encoding='utf-8') as handle:
            for line in handle:
                if line.strip():
                    row = json.loads(line)
                    total += row['quantity'] * table[(row['provider'], row['model'], row['unit'])]
    return total


class Budget:
    def __init__(self, cap):
        self.cap, self.table = min(cap, CAP), prices()
        for model in (DRAFT_MODEL, CHECK_MODEL):
            for unit in ('input_tokens', 'output_tokens'):
                if (PROVIDER, model, unit) not in self.table:
                    sys.exit(f'no price line for {PROVIDER} {model} {unit} in {PRICES}')
        self.total = spent()
        self.pending = 0.0
        self.lock = threading.Lock()

    def reserve(self, model, prompt_chars, max_out):
        worst = (prompt_chars / 2.5) * self.table[(PROVIDER, model, 'input_tokens')] + max_out * self.table[(PROVIDER, model, 'output_tokens')]
        with self.lock:
            if self.total + self.pending + worst > self.cap:
                raise SystemExit(f'spend counter: ${self.total:.4f} spent, ${self.pending:.4f} in flight, the next call could cost ${worst:.4f}, cap ${self.cap:.2f}: refused')
            self.pending += worst
        return worst

    def release(self, worst):
        with self.lock:
            self.pending -= worst

    def record(self, model, usage):
        with self.lock:
            self._record(model, usage)

    def _record(self, model, usage):
        lines = []
        for unit, keys in (('input_tokens', ('input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens')), ('output_tokens', ('output_tokens',))):
            quantity = sum(int(usage.get(key) or 0) for key in keys)
            lines.append({'step': STEP, 'provider': PROVIDER, 'model': model, 'unit': unit, 'quantity': quantity, 'reported_by': 'response'})
            self.total += quantity * self.table[(PROVIDER, model, unit)]
        with open(usage_path(), 'a', encoding='utf-8') as handle:
            for line in lines:
                handle.write(json.dumps(line) + '\n')


def gate_paid(head_file):
    try:
        with open(PREFLIGHT, encoding='utf-8') as handle:
            body = handle.read().strip().splitlines()
    except OSError:
        body = []
    if FAKE:
        return
    if not body or body[-1].strip() != 'ok preflight':
        sys.exit(f'{PREFLIGHT} does not end with "ok preflight": run the preflight of step {STEP} first')
    os.makedirs(OUT, exist_ok=True)
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    path = os.path.join(OUT, head_file)
    if not os.path.isfile(path):
        with open(path, 'w', encoding='utf-8') as handle:
            handle.write(head + '\n')


def ssl_context():
    for name in ('SSL_CERT_FILE', 'REQUESTS_CA_BUNDLE', 'NODE_EXTRA_CA_CERTS'):
        if os.environ.get(name) and os.path.isfile(os.environ[name]):
            return ssl.create_default_context(cafile=os.environ[name])
    if os.path.isfile('/root/.ccr/ca-bundle.crt'):
        return ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt')
    return ssl.create_default_context()


def call(budget, model, system, user, max_out):
    """One chat completion; returns the parsed JSON object of the reply (or None) after recording its usage."""
    if FAKE:
        return None
    worst = budget.reserve(model, len(system) + len(user), max_out)
    try:
        return _call(budget, model, system, user, max_out)
    finally:
        budget.release(worst)


def _call(budget, model, system, user, max_out):
    from rag_eval.golden_review.credentials import PROVIDER_BASE_URL, resolve_anthropic_key
    if URL != PROVIDER_BASE_URL + '/v1/messages':
        raise SystemExit('the call address is not the provider address of the evaluation key')
    body = {'model': model, 'max_tokens': max_out, 'system': system, 'messages': [{'role': 'user', 'content': user}],
            'thinking': {'type': 'between_tools'}} if model == DRAFT_MODEL else {
        'model': model, 'max_tokens': max_out, 'system': system, 'messages': [{'role': 'user', 'content': user}],
        'thinking': {'type': 'adaptive'}, 'output_config': {'effort': 'low'}}
    request = urllib.request.Request(URL, data=json.dumps(body).encode(), method='POST', headers={
        'content-type': 'application/json', 'anthropic-version': '2023-06-01', 'x-api-key': resolve_anthropic_key(),
    })
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=120, context=ssl_context()) as response:
                reply = json.loads(response.read())
            break
        except urllib.error.HTTPError as error:
            if error.code in (429, 500, 502, 503, 529) and attempt < 3:
                time.sleep(5 * (attempt + 1))
                continue
            raise SystemExit(f'provider error HTTP {error.code}: {error.read()[:300]!r}')
        except (urllib.error.URLError, TimeoutError) as error:
            if attempt < 3:
                time.sleep(5 * (attempt + 1))
                continue
            raise SystemExit(f'network error: {error}')
    if reply.get('usage'):
        budget.record(model, reply['usage'])
    else:
        raise SystemExit('the provider response carries no usage field: stopped (rule V-11)')
    text = ''.join(block.get('text', '') for block in reply.get('content') or [] if block.get('type') == 'text')
    match = re.search(r'\{.*\}', text, re.S)
    try:
        return json.loads(match.group(0)) if match else None
    except ValueError:
        return None


# ---------- slots (what each item is drafted from) ----------

def answerable_units(corpus, group, min_chars=200):
    row = corpus.current(group)
    out = []
    for head, body in units(row['md_path']):
        if len(body) >= min_chars and (article_key(head) or row['tier'] == 'D'):
            out.append((head, body))
    return out


def build_slots(corpus, kind, half, count, rng):
    """Seeded source choice for one type and half; every slot names its units by manifest row and heading."""
    slots = []
    if kind in ('rule_lookup', 'norm_reference', 'definition'):
        pool = []
        for group in corpus.groups(half, ('A', 'A-hist', 'B', 'C')):
            row = corpus.current(group)
            for head, body in answerable_units(corpus, group):
                if kind == 'definition' and not DEF_RE.search(body):
                    continue
                pool.append((group, row['md_path'], head))
        # spread over groups: shuffle, then round-robin by group
        rng.shuffle(pool)
        by_group = {}
        for entry in pool:
            by_group.setdefault(entry[0], []).append(entry)
        order = sorted(by_group)
        rng.shuffle(order)
        while len(slots) < count and any(by_group.values()):
            for group in order:
                if by_group[group] and len(slots) < count:
                    g, md, head = by_group[group].pop()
                    slot = {'units': [[md, head]], 'group': g}
                    if kind == 'norm_reference':
                        slot['cite'] = CITE_STYLES[len(slots) % len(CITE_STYLES)]
                    slots.append(slot)
    elif kind == 'multi_unit':
        groups = corpus.groups(half, ('A', 'A-hist', 'B', 'C'))
        rng.shuffle(groups)
        cands = []
        for group in groups:
            us = answerable_units(corpus, group, 150)
            if len(us) >= 2:
                cands.append((group, us))
        i = 0
        while len(slots) < count and cands:
            group, us = cands[i % len(cands)]
            j = rng.randrange(len(us) - 1)
            md = corpus.current(group)['md_path']
            slot = {'units': [[md, us[j][0]], [md, us[j + 1][0]]], 'group': group}
            if slot not in slots:
                slots.append(slot)
            i += 1
            if i > count * 20:
                break
    elif kind == 'point_in_time':
        pool = []
        for group in corpus.groups(half, ('A', 'A-hist')):
            rows = corpus.by_group[group]
            if len(rows) < 2:
                continue
            current = rows[-1]
            cur = {article_key(h): (h, b) for h, b in units(current['md_path']) if article_key(h) and len(b) >= 150}
            for old in rows[:-1]:
                for head, body in units(old['md_path']):
                    key = article_key(head)
                    if key in cur and len(body) >= 150 and body != cur[key][1]:
                        pool.append({'units': [[old['md_path'], head], [current['md_path'], cur[key][0]]], 'group': group,
                                     'dates': [old['version_date'], current['version_date']]})
        rng.shuffle(pool)
        slots = pool[:count]
    elif kind == 'decision':
        groups = corpus.groups(half, ('D',))
        rng.shuffle(groups)
        for group in groups[:count]:
            md = corpus.current(group)['md_path']
            heads = [h for h, b in units(md) if b]
            if 'Dispositivo' in heads:
                slots.append({'units': [[md, 'Dispositivo']], 'group': group,
                              'context': [h for h in ('Epigrafe', 'Motivazione') if h in heads]})
    elif kind == 'n1':
        present = {(r['act_type'].upper(), r['source_key']) for r in corpus.rows}
        keys = {r['source_key'] for r in corpus.rows}
        with open(os.path.join(CORPUS, 'work', 'national-index.json'), encoding='utf-8') as handle:
            index = json.load(handle)
        pool = []
        for act in index:
            if act.get('excluded') or not act.get('number') or not act.get('date'):
                continue
            if any(k.endswith(f"{act['date']};{act['number']}") for k in keys):
                continue
            pool.append({'act': {k: act[k] for k in ('type', 'date', 'number', 'title')}})
        rng.shuffle(pool)
        slots = pool[:count]
        del present
    elif kind == 'n2':
        groups = corpus.groups(half, ('A', 'A-hist', 'B', 'C'))
        rng.shuffle(groups)
        for group in groups:
            nums = [int(re.match(r'\d+', article_key(h)).group(0)) for h, _ in units(corpus.current(group)['md_path']) if article_key(h)]
            if not nums:
                continue
            missing = max(nums) + rng.randint(3, 40)
            slots.append({'group': group, 'article': str(missing)})
            if len(slots) >= count:
                break
    elif kind == 'n3':
        groups = [g for g in corpus.groups(half, ('A', 'A-hist', 'B', 'C')) if re.match(r'^\d{4}', (corpus.meta.get(g) or {}).get('date') or corpus.current(g)['year'] or '')]
        rng.shuffle(groups)
        for group in groups:
            meta = corpus.meta.get(group) or {}
            raw = meta.get('date') or corpus.current(group)['year']
            year = int(raw[:4])
            if year < 1900 and group != 'A01':
                pass
            arts = [article_key(h) for h, _ in units(corpus.current(group)['md_path']) if article_key(h)]
            if not arts:
                continue
            before = year - rng.randint(2, 15)
            slots.append({'group': group, 'article': rng.choice(arts), 'date': f'{before}-{rng.randint(1, 12):02d}-{rng.randint(1, 28):02d}'})
            if len(slots) >= count:
                break
    elif kind == 'n4':
        slots = [{'topic': N4_TOPICS[(i + (0 if half == 'dev' else 7)) % len(N4_TOPICS)], 'n': i} for i in range(count)]
    return slots


# ---------- prompts ----------

SYSTEM = ("Sei un giurista italiano che prepara un set di valutazione per un sistema di ricerca su testi normativi e "
          "sentenze. Rispondi solo con un oggetto JSON valido, senza testo prima o dopo. Le domande sono in italiano, "
          "naturali, autonome (comprensibili senza vedere il testo), e non copiano frasi del testo.")


def clip(text):
    return text if len(text) <= MAX_UNIT_CHARS else text[:MAX_UNIT_CHARS] + '\n[...]'


def cite_phrase(corpus, group, article, style):
    short, title = corpus.citation(group)
    art = article.replace('-', '-')
    return {'s1': f'art. {art} {short}', 's2': f"articolo {art} del {title}", 's3': f"l'art. {art} del {short}",
            's4': f'{short}, art. {art}', 's5': f'art. {art} ({title})'}[style]


def prompt_for(corpus, kind, slot, base=None):
    if kind in ('rule_lookup', 'norm_reference', 'definition'):
        md, head = slot['units'][0]
        short, title = corpus.citation(slot['group'])
        text = clip(unit_text(md, head))
        if kind == 'norm_reference':
            extra = f"Scrivi una domanda che citi la disposizione esattamente con questa forma: \"{cite_phrase(corpus, slot['group'], article_key(head) or head, slot['cite'])}\"."
        elif kind == 'rule_lookup':
            extra = "Scrivi una domanda su cosa prevede questa disposizione, descrivendone l'oggetto (puoi nominare l'atto ma NON il numero dell'articolo)."
        else:
            extra = "Scrivi una domanda che chieda il significato di un termine definito in questo testo, ai fini dell'atto."
        return (f"Atto: {title} ({short})\nUnità: {head}\nTesto:\n{text}\n\n{extra}\n"
                "Poi una risposta breve (una o due frasi) e una citazione testuale (\"quote\"): da 8 a 60 parole copiate "
                "carattere per carattere dal testo. La risposta deve dire SOLO ciò che la citazione contiene: ogni elemento "
                "della risposta deve trovarsi nella citazione.\n"
                'JSON: {"question": "...", "answer": "...", "quote": "..."}')
    if kind == 'multi_unit':
        short, title = corpus.citation(slot['group'])
        parts = '\n\n'.join(f"Unità {i + 1}: {h}\n{clip(unit_text(md, h))[:3000]}" for i, (md, h) in enumerate(slot['units']))
        return (f"Atto: {title} ({short})\n{parts}\n\nScrivi una domanda la cui risposta richiede ENTRAMBE le unità. "
                "Poi una risposta breve e due citazioni testuali (da 8 a 60 parole ciascuna, copiate carattere per "
                "carattere), la prima dall'unità 1, la seconda dall'unità 2. La risposta deve dire SOLO ciò che le due "
                "citazioni contengono.\n"
                'JSON: {"question": "...", "answer": "...", "quotes": ["...", "..."]}')
    if kind == 'point_in_time':
        short, title = corpus.citation(slot['group'])
        (md_old, h_old), (md_new, h_new) = slot['units']
        return (f"Atto: {title} ({short})\nVersione in vigore dal {slot['dates'][0]}, {h_old}:\n{clip(unit_text(md_old, h_old))[:3000]}\n\n"
                f"Versione vigente (dal {slot['dates'][1]}), {h_new}:\n{clip(unit_text(md_new, h_new))[:3000]}\n\n"
                f"Scrivi una domanda su che cosa è cambiato in questa disposizione tra la versione in vigore al {slot['dates'][0]} "
                "e quella vigente (citando la data). Poi una risposta breve, due sotto-domande (una per versione) e due "
                "citazioni testuali di 8-60 parole copiate carattere per carattere: la prima dalla versione storica, la "
                "seconda dalla versione vigente, che mostrino la differenza. Le due versioni sono la STESSA disposizione; "
                "la risposta descrive solo la differenza visibile nelle due citazioni.\n"
                'JSON: {"question": "...", "answer": "...", "sub_questions": ["...", "..."], "quotes": ["...", "..."]}')
    if kind == 'decision':
        md, head = slot['units'][0]
        short, title = corpus.citation(slot['group'])
        ctx = '\n\n'.join(f"{h}:\n{unit_text(md, h)[:2500]}" for h in slot['context'])
        return (f"Decisione: {title} ({short})\n{ctx}\n\nDispositivo:\n{clip(unit_text(md, head))[:3000]}\n\n"
                "Scrivi una domanda su che cosa ha deciso la Corte e su quale disposizione (nomina la decisione). Poi una "
                "risposta breve e una citazione testuale di 8-60 parole copiata carattere per carattere dal Dispositivo. "
                "La risposta deve dire SOLO ciò che la citazione del Dispositivo contiene.\n"
                'JSON: {"question": "...", "answer": "...", "quote": "..."}')
    if kind == 'paraphrase':
        return (f"Domanda tecnica: {base['question']}\nRisposta: {base['expected_answer']}\n\n"
                "Riscrivi la domanda come la porrebbe una persona senza formazione giuridica, con parole comuni, senza "
                "numeri di articolo e senza termini tecnici dove possibile, mantenendo lo stesso significato.\n"
                'JSON: {"question": "..."}')
    if kind == 'n1':
        act = slot['act']
        return (f"Atto (NON presente nella raccolta): {act['type']} {act['date']} n. {act['number']}, \"{act['title']}\"\n"
                "Scrivi una domanda su che cosa prevede questo atto (citandolo con tipo, numero e anno).\n"
                'JSON: {"question": "..."}')
    if kind == 'n2':
        short, title = corpus.citation(slot['group'])
        return (f"Atto: {title} ({short}). Scrivi una domanda su che cosa prevede l'articolo {slot['article']} di questo atto, "
                f"citandolo come art. {slot['article']} {short}.\n" 'JSON: {"question": "..."}')
    if kind == 'n3':
        short, title = corpus.citation(slot['group'])
        return (f"Atto: {title} ({short}). Scrivi una domanda su che cosa prevedeva l'art. {slot['article']} di questo atto "
                f"alla data del {slot['date']} (citala nella domanda).\n" 'JSON: {"question": "..."}')
    if kind == 'n4':
        return (f"Scrivi una domanda fattuale di cultura generale sul tema \"{slot['topic']}\" a cui nessun testo "
                "normativo o giuridico può rispondere. Variante numero " + str(slot['n']) + '.\nJSON: {"question": "..."}')
    raise ValueError(kind)


# ---------- items ----------

def exact_quote(body, quote):
    """The source substring a model quote stands for when it differs only in whitespace; else the quote unchanged (the check drops it)."""
    quote = quote.strip().strip('"').strip('\u201c\u201d').strip()
    if not quote or quote in body:
        return quote
    pattern = r'\s+'.join(re.escape(word) for word in quote.split())
    match = re.search(pattern, body)
    return match.group(0) if match else quote


def build_item(corpus, kind, half, slot, reply, item_id, base=None):
    tags = ['type:' + kind]
    if kind in REFUSALS:
        tags += ['refusal_kind:' + kind[1]]
        if not reply or not reply.get('question'):
            return None
        data = dict(id=item_id, question=reply['question'].strip(), language='it', category='no_answer', answerable=False,
                    review_status='draft', provenance='claude_draft', split=half, tags=tags)
        return GoldenItem.model_validate(data)
    if kind == 'paraphrase':
        if not reply or not reply.get('question'):
            return None
        tier = next((t for t in base['tags'] if t.startswith('tier:')), 'tier:unknown')
        tags += [tier, 'pair:' + base['id']]
        data = dict(id=item_id, question=reply['question'].strip(), language='it', category='colloquial', answerable=True,
                    expected_answer=base['expected_answer'], gold_evidence=base['gold_evidence'], review_status='draft',
                    provenance='paraphrased', split=half, tags=tags)
        return GoldenItem.model_validate(data)
    if not reply:
        return None
    quotes = reply.get('quotes') or ([reply['quote']] if reply.get('quote') else [])
    if len(quotes) != len(slot['units']):
        return None
    row = corpus.current(slot['group'])
    tags += ['tier:' + row['tier']]
    if kind == 'norm_reference':
        tags += ['cite:' + slot['cite']]
    spans = [{'document': doc_name(row), 'section': head, 'quote': exact_quote(unit_text(md, head) or '', str(q))} for (md, head), q in zip(slot['units'], quotes)]
    data = dict(id=item_id, question=str(reply.get('question') or '').strip(), language='it', category=CATEGORY[kind],
                answerable=True, expected_answer=str(reply.get('answer') or '').strip(), gold_evidence=spans,
                review_status='draft', provenance='claude_draft', split=half, tags=tags)
    if kind == 'point_in_time':
        subs = reply.get('sub_questions') or []
        if len(subs) != 2:
            return None
        tags += ['version_date:' + slot['dates'][0]]
        data['sub_questions'] = [{'index': i, 'gold_spans': [spans[i]]} for i in range(2)]
    try:
        return GoldenItem.model_validate(data)
    except Exception:
        return None


def fake_reply(corpus, kind, slot, base=None):
    def sentence(md, head):
        text = re.sub(r'\s+', ' ', unit_text(md, head) or '')
        words = text.split(' ')
        return ' '.join(words[:12])
    if kind in ('n1', 'n2', 'n3', 'n4'):
        return {'question': f'domanda finta {kind} {json.dumps(slot, sort_keys=True)[:60]}'}
    if kind == 'paraphrase':
        return {'question': 'in parole semplici: ' + base['question']}
    quotes = [sentence(md, h) for md, h in slot['units']]
    reply = {'question': f'domanda finta {kind} {slot["units"][0][1][:30]} {len(slot["units"])} {slot["group"]} {slot["units"][-1][0][-14:]}',
             'answer': 'risposta finta'}
    if len(quotes) == 1:
        reply['quote'] = quotes[0]
    else:
        reply['quotes'] = quotes
        reply['sub_questions'] = ['a', 'b']
    return reply


def sources_path():
    return os.path.join(OUT, 'draft-sources.jsonl')


def draft_file(kind, half, attempt):
    return os.path.join(OUT, f'draft-{SHORT[kind]}-{half}' + (f'.r{attempt}' if attempt else '') + '.jsonl')


def draft_kind(corpus, budget, kind, half, attempt):
    rng = random.Random(f'{SEED}:{kind}:{half}:{attempt}')
    count = SURPLUS[kind]
    path = draft_file(kind, half, attempt)
    if os.path.isfile(path):
        print(f'{path} exists, skipped')
        return
    made, sources = [], []
    if kind == 'paraphrase':
        rl = [json.loads(l) for l in open(latest_file('rule_lookup', half), encoding='utf-8') if l.strip()]
        rng.shuffle(rl)
        pairs = [(None, base) for base in rl[:count]]
    else:
        pairs = [(slot, None) for slot in build_slots(corpus, kind, half, count, rng)]
    if len(pairs) < count:
        print(f'{kind} {half}: only {len(pairs)} sources for {count} slots')
    def one(n_pair):
        n, (slot, base) = n_pair
        user = prompt_for(corpus, kind, slot, base)
        return fake_reply(corpus, kind, slot, base) if FAKE else call(budget, DRAFT_MODEL, SYSTEM, user, MAX_OUT['draft'])
    for slot_ in [p[0] for p in pairs if p[0] is not None]:
        for md, head in slot_.get('units', []):
            units(md)
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        replies = list(pool.map(one, enumerate(pairs)))
    for n, ((slot, base), reply) in enumerate(zip(pairs, replies)):
        item_id = f'd-{SHORT[kind]}-{half}-' + (f'r{attempt}-' if attempt else '') + f'{n:04d}'
        item = build_item(corpus, kind, half, slot, reply, item_id, base)
        if item is None:
            print(f'{item_id}: no valid item from the reply, dropped')
            continue
        made.append(item)
        if base is not None:
            src = next(s for s in all_sources() if s['id'] == base['id'])
            sources.append({'id': item_id, 'kind': kind, 'units': src['units'], 'group': src['group'], 'base': base['id']})
        else:
            sources.append({'id': item_id, 'kind': kind, **slot})
    with open(path, 'w', encoding='utf-8') as handle:
        for item in made:
            handle.write(item.model_dump_json(exclude_none=True) + '\n')
    with open(sources_path(), 'a', encoding='utf-8') as handle:
        for src in sources:
            handle.write(json.dumps(src, ensure_ascii=False) + '\n')
    print(f'{kind} {half}: {len(made)} of {len(pairs)} drafted -> {path}  (spend so far ${budget.total:.2f})')


def latest_file(kind, half):
    best = None
    for attempt in (0, 1, 2):
        if os.path.isfile(draft_file(kind, half, attempt)):
            best = draft_file(kind, half, attempt)
    return best


def all_sources():
    if not os.path.isfile(sources_path()):
        return []
    return [json.loads(l) for l in open(sources_path(), encoding='utf-8') if l.strip()]


# ---------- local checks ----------

def norm(text):
    return re.sub(r'\s+', ' ', text).strip()


def run_checks(corpus, write=True):
    sources = {s['id']: s for s in all_sources()}
    kept, report = [], {}
    questions = set()
    corpus_keys = {r['source_key'] for r in corpus.rows}
    for kind in TYPES:
        for half in HALVES:
            path = latest_file(kind, half)
            items = [json.loads(l) for l in open(path, encoding='utf-8')] if path else []
            stats = report.setdefault(f'{kind}/{half}', {'drafted': len(items), 'kept': 0, 'target': TARGETS[kind], 'dropped': {}})
            for item in items:
                why = check_item(corpus, corpus_keys, sources.get(item['id']), item, half)
                key = norm(item['question']).casefold()
                if not why and key in questions:
                    why = 'duplicate question'
                if why:
                    stats['dropped'][why] = stats['dropped'].get(why, 0) + 1
                    continue
                questions.add(key)
                GoldenItem.model_validate(item)
                kept.append(item)
                stats['kept'] += 1
    styles = {t[5:] for i in kept for t in i['tags'] if t.startswith('cite:')}
    if write:
        with open(os.path.join(OUT, 'draft-checked.jsonl'), 'w', encoding='utf-8') as handle:
            for item in kept:
                handle.write(json.dumps(item, ensure_ascii=False) + '\n')
    short = [k for k, v in report.items() if v['kept'] < v['target']]
    return kept, report, styles, short


def check_item(corpus, corpus_keys, src, item, half):
    if src is None:
        return 'no source record'
    if item['split'] != half:
        return 'split field'
    kind = src['kind']
    if kind in ('rule_lookup', 'norm_reference', 'multi_unit', 'point_in_time', 'definition', 'decision', 'paraphrase'):
        for (md, head), span in zip(src['units'], item['gold_evidence']):
            split, group = corpus.split_of_md(md)
            if split != half or split == 'train':
                return 'G3-1 split'
            body = unit_text(md, head)
            if body is None:
                return 'G3-2 unit missing'
            if span['quote'] not in body:
                return 'G3-2 quote not verbatim'
            if norm(span['quote']).casefold() in norm(item['question']).casefold():
                return 'question contains quote'
            if span['section'] != head or span['document'] != doc_name(corpus.current(group)):
                return 'span names another unit'
        if len(src['units']) != len(item['gold_evidence']):
            return 'span count'
        return None
    if kind == 'n1':
        act = src['act']
        if any(k.endswith(f"{act['date']};{act['number']}") for k in corpus_keys):
            return 'kind 1: act is in the corpus'
        return None
    if kind == 'n2':
        nums = {article_key(h) for h, _ in units(corpus.current(src['group'])['md_path']) if article_key(h)}
        if src['article'] in nums or any(n.split('-')[0] == src['article'] for n in nums):
            return 'kind 2: unit exists'
        if src['article'] not in item['question']:
            return 'kind 2: question does not cite the article'
        return None
    if kind == 'n3':
        meta = corpus.meta.get(src['group']) or {}
        raw = meta.get('date') or corpus.current(src['group'])['year']
        act_date = raw if len(raw) >= 10 else raw[:4] + '-01-01'
        if not src['date'] < act_date:
            return 'kind 3: date not before the act'
        if src['date'][:4] not in item['question']:
            return 'kind 3: question does not name the date'
        return None
    return None


# ---------- spot check ----------

CHECK_SYSTEM = ("Sei un revisore giuridico. Ricevi una domanda di valutazione, la risposta attesa e il testo sorgente. "
                "Rispondi solo con JSON.")


def window(body, quote, size=1800):
    """The part of a unit the checker reads: the whole unit when short, else the stretch around the quote."""
    if len(body) <= 2 * size + len(quote):
        return body
    at = max(body.find(quote), 0)
    return ('[...] ' if at > size else '') + body[max(0, at - size): at + len(quote) + size] + ' [...]'


def spot_prompt(item, src):
    if src['kind'] in REFUSALS:
        return (f"Domanda: {item['question']}\nDichiarazione: la raccolta NON contiene la risposta ({json.dumps({k: v for k, v in src.items() if k not in ('id',)}, ensure_ascii=False)[:600]}).\n"
                "La domanda è chiara, in italiano corretto, e coerente con il tipo di domanda senza risposta descritto? "
                'JSON: {"verdict": "ok" | "error", "reason": "..."}')
    context = ''.join(f"[{h}, contesto]\n{(unit_text(src['units'][0][0], h) or '')[:2500]}\n\n" for h in src.get('context') or [])
    texts = context + '\n\n'.join(f"[{h}]\n{window(unit_text(md, h) or '', span['quote'])}" for (md, h), span in zip(src['units'], item['gold_evidence']))
    return (f"Domanda: {item['question']}\nRisposta attesa: {item.get('expected_answer')}\nCitazioni: "
            f"{json.dumps([s['quote'] for s in item['gold_evidence']], ensure_ascii=False)}\n\nTesto sorgente:\n{texts}\n\n"
            "La domanda e la risposta attesa sono state scritte sul testo mostrato. La risposta attesa è corretta secondo il testo, la domanda è chiara e risolvibile con il testo, e "
            "le citazioni sostengono la risposta? Se c'è un errore, verdict \"error\".\n"
            'JSON: {"verdict": "ok" | "error", "reason": "..."}')


def spotcheck(corpus, n):
    budget = Budget(CAP)
    gate_paid('run-head-spotcheck.txt')
    checked = [json.loads(l) for l in open(os.path.join(OUT, 'draft-checked.jsonl'), encoding='utf-8')]
    sources = {s['id']: s for s in all_sources()}
    by_type = {}
    for item in checked:
        kind = next(t[5:] for t in item['tags'] if t.startswith('type:'))
        by_type.setdefault(kind, []).append(item)
    rng = random.Random(f'{SEED}:spotcheck')
    kinds = sorted(by_type)
    per = {k: n // len(kinds) for k in kinds}
    for k in kinds[: n - sum(per.values())]:
        per[k] += 1
    results = []
    for kind in kinds:
        for item in rng.sample(by_type[kind], min(per[kind], len(by_type[kind]))):
            reply = {'verdict': 'ok', 'reason': 'fake'} if FAKE else call(budget, CHECK_MODEL, CHECK_SYSTEM, spot_prompt(item, sources[item['id']]), MAX_OUT['check'])
            verdict = (reply or {}).get('verdict')
            results.append({'id': item['id'], 'type': kind, 'verdict': verdict if verdict in ('ok', 'error') else 'error',
                            'reason': (reply or {}).get('reason', 'no parsable reply')})
    rates = {}
    for kind in kinds:
        mine = [r for r in results if r['type'] == kind]
        errors = sum(1 for r in mine if r['verdict'] == 'error')
        rates[kind] = {'read': len(mine), 'errors': errors, 'rate': round(errors / len(mine), 4) if mine else None}
    previous = {}
    path = os.path.join(OUT, 'spotcheck.json')
    if os.path.isfile(path):
        previous = json.load(open(path, encoding='utf-8'))
    out = {'model': CHECK_MODEL, 'n': len(results), 'per_type': rates, 'items': results,
           'redraft_needed': sorted(k for k, v in rates.items() if v['rate'] is not None and v['rate'] > 0.10),
           'earlier': previous or None}
    with open(path, 'w', encoding='utf-8') as handle:
        json.dump(out, handle, ensure_ascii=False, indent=1)
    print(json.dumps({'per_type': rates, 'redraft_needed': out['redraft_needed'], 'spend': round(budget.total, 4)}, indent=1))


def spot_type(corpus, kind):
    """After a redraft for the spot check: re-read only the redrafted type (same per-type count)."""
    spotcheck_subset(corpus, kind)


def spotcheck_subset(corpus, kind):
    path = os.path.join(OUT, 'spotcheck.json')
    data = json.load(open(path, encoding='utf-8'))
    budget = Budget(CAP)
    checked = [json.loads(l) for l in open(os.path.join(OUT, 'draft-checked.jsonl'), encoding='utf-8')]
    sources = {s['id']: s for s in all_sources()}
    mine = [i for i in checked if ('type:' + kind) in i['tags']]
    n = data['per_type'].get(kind, {}).get('read') or 6
    rng = random.Random(f'{SEED}:spotcheck:{kind}:r1')
    results = []
    for item in rng.sample(mine, min(n, len(mine))):
        reply = {'verdict': 'ok', 'reason': 'fake'} if FAKE else call(budget, CHECK_MODEL, CHECK_SYSTEM, spot_prompt(item, sources[item['id']]), MAX_OUT['check'])
        verdict = (reply or {}).get('verdict')
        results.append({'id': item['id'], 'type': kind, 'verdict': verdict if verdict in ('ok', 'error') else 'error', 'reason': (reply or {}).get('reason', '')})
    errors = sum(1 for r in results if r['verdict'] == 'error')
    data.setdefault('after_redraft', {})[kind] = {'read': len(results), 'errors': errors, 'rate': round(errors / len(results), 4) if results else None, 'items': results}
    with open(path, 'w', encoding='utf-8') as handle:
        json.dump(data, handle, ensure_ascii=False, indent=1)
    print(json.dumps({kind: data['after_redraft'][kind] | {'items': len(results)}, 'spend': round(budget.total, 4)}))



# ---------- machine review (step OS-06-2, Amendment 1) ----------

REVIEW_STEP = 'OS-06-2'
REVIEW_MODEL = 'claude-fable-5-2'
REVIEW_EFFORT = 'medium'
REVIEW_MAX = {1: 800, 2: 2000}
REVIEW_DIR = os.path.join(OUT, 'review')
REVIEW_PREFLIGHT = 'eval/golden/private/legal/preflight/preflight-OS-06-2.txt'
VERDICT_SCHEMA = {'type': 'object', 'properties': {'verdict': {'type': 'string', 'enum': ['ok', 'error']},
                                                   'reason': {'type': 'string'}},
                  'required': ['verdict', 'reason'], 'additionalProperties': False}


def question_key(question):
    return hashlib.sha256(str(question).encode('utf-8')).hexdigest()[:16]


def item_kind(item):
    return next(t[5:] for t in item['tags'] if t.startswith('type:'))


def refusal_facts(corpus, src):
    kind = src['kind']
    if kind == 'n1':
        return {'atto citato (non presente nella raccolta)': src.get('act')}
    if kind == 'n2':
        row = corpus.current(src['group'])
        nums = [article_key(h) for h, _ in units(row['md_path']) if article_key(h)]
        return {'atto': corpus.citation(src['group'])[1], 'articolo chiesto': src.get('article'),
                'articoli presenti nella raccolta per questo atto': f'{nums[0]} ... {nums[-1]} ({len(nums)} articoli)' if nums else 'nessuno'}
    if kind == 'n3':
        meta = corpus.meta.get(src['group']) or {}
        return {'atto': corpus.citation(src['group'])[1], 'data dell\'atto': meta.get('date') or corpus.current(src['group'])['year'],
                'data chiesta': src.get('date'), 'articolo': src.get('article')}
    return {'tema': src.get('topic')}


def review_prompt(corpus, item, src):
    """The spot-check request of G3-4 with the whole source units (nothing truncated)."""
    if src['kind'] in REFUSALS:
        return (f"Domanda: {item['question']}\nDichiarazione: la raccolta NON contiene la risposta "
                f"({json.dumps(refusal_facts(corpus, src), ensure_ascii=False)}).\n"
                "La domanda è chiara, in italiano corretto, e coerente con il tipo di domanda senza risposta descritto? "
                'JSON: {"verdict": "ok" | "error", "reason": "..."}')
    md0 = src['units'][0][0]
    context = ''.join(f"[{h}, contesto]\n{unit_text(md0, h) or ''}\n\n" for h in src.get('context') or [])
    texts = context + '\n\n'.join(f"[{h}]\n{unit_text(md, h) or ''}" for md, h in src['units'])
    return (f"Domanda: {item['question']}\nRisposta attesa: {item.get('expected_answer')}\nCitazioni: "
            f"{json.dumps([s['quote'] for s in item['gold_evidence']], ensure_ascii=False)}\n\nTesto sorgente:\n{texts}\n\n"
            "La domanda e la risposta attesa sono state scritte sul testo mostrato. La risposta attesa è corretta secondo il testo, "
            "la domanda è chiara e risolvibile con il testo, e le citazioni sostengono la risposta? Se c'è un errore, verdict \"error\".\n"
            'JSON: {"verdict": "ok" | "error", "reason": "..."}')


def review_params(corpus, item, src, round_):
    return {'model': REVIEW_MODEL, 'max_tokens': REVIEW_MAX[round_], 'system': CHECK_SYSTEM,
            'messages': [{'role': 'user', 'content': review_prompt(corpus, item, src)}],
            'output_config': {'effort': REVIEW_EFFORT, 'format': {'type': 'json_schema', 'schema': VERDICT_SCHEMA}}}


def review_client():
    from rag_eval.golden_review.credentials import PROVIDER_BASE_URL, resolve_anthropic_key
    for name in ('ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'FT_ANTHROPIC_API_KEY'):
        if os.environ.get(name):
            sys.exit(f'{name} is set: run under env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY')
    import anthropic
    return anthropic.Anthropic(api_key=resolve_anthropic_key(), base_url=PROVIDER_BASE_URL, max_retries=0)


def review_table():
    table = prices()
    for unit in ('batch_input_tokens', 'batch_output_tokens'):
        if ('Anthropic', REVIEW_MODEL, unit) not in table:
            sys.exit(f'no price line for Anthropic {REVIEW_MODEL} {unit} in {PRICES}')
    return table


def review_usage_path():
    return os.path.join(OUT, 'usage-review.jsonl')


def review_spent(table):
    total = 0.0
    if os.path.isfile(review_usage_path()):
        for line in open(review_usage_path(), encoding='utf-8'):
            if line.strip():
                row = json.loads(line)
                total += row['quantity'] * table[(row['provider'], row['model'], row['unit'])]
    return total


def machine_path():
    return os.path.join(REVIEW_DIR, 'machine-review.jsonl')


def review_targets(round_):
    items = [json.loads(l) for l in open(os.path.join(OUT, 'draft-checked.jsonl'), encoding='utf-8')]
    if round_ == 1:
        return items
    resend = set()
    for line in open(os.path.join(REVIEW_DIR, 'round-1-results.jsonl'), encoding='utf-8'):
        row = json.loads(line)
        if row['result_type'] != 'succeeded' or row.get('stop_reason') == 'max_tokens':
            resend.add(row['question_key'])
    return [i for i in items if question_key(i['question']) in resend]


def count_input(client, params):
    if FAKE:
        return int(sum(len(m['content']) for m in params['messages']) / 3 + len(params['system']) / 3 + 60)
    p = {k: v for k, v in params.items() if k in ('model', 'system', 'messages', 'output_config')}
    for attempt in range(5):
        try:
            return client.messages.count_tokens(**p).input_tokens
        except Exception as error:
            if attempt == 4:
                raise SystemExit(f'token counting failed: {type(error).__name__}')
            time.sleep(3 * (attempt + 1))


def cmd_review(args):
    if args.round not in (1, 2):
        sys.exit('--round is 1 or 2')
    corpus, table = Corpus(), review_table()
    os.makedirs(REVIEW_DIR, exist_ok=True)
    prompt_path = os.path.join(REVIEW_DIR, 'reader-prompt.txt')
    if not os.path.isfile(prompt_path):
        open(prompt_path, 'w', encoding='utf-8').write(CHECK_SYSTEM)
    if not args.count_only and not FAKE:
        try:
            body = open(REVIEW_PREFLIGHT, encoding='utf-8').read().strip().splitlines()
        except OSError:
            body = []
        if not body or body[-1].strip() != 'ok preflight':
            sys.exit(f'{REVIEW_PREFLIGHT} does not end with "ok preflight": run the preflight of step {REVIEW_STEP} first')
    if args.round == 2 and os.path.isfile(os.path.join(REVIEW_DIR, 'batch-2.txt')):
        sys.exit('round 2 was already sent')
    if args.round == 1 and not args.count_only and os.path.isfile(os.path.join(REVIEW_DIR, 'batch-1.txt')):
        sys.exit('round 1 was already sent')
    client = None if FAKE else review_client()
    sources = {s['id']: s for s in all_sources()}
    targets = review_targets(args.round)
    requests = [(question_key(i['question']), review_params(corpus, i, sources[i['id']], args.round)) for i in targets]
    keys = [k for k, _ in requests]
    if len(set(keys)) != len(keys):
        sys.exit('two items share a question key')
    with ThreadPoolExecutor(max_workers=4) as pool:
        counts = list(pool.map(lambda kp: count_input(client, kp[1]), requests))
    tokens = sum(counts)
    bound = tokens * table[('Anthropic', REVIEW_MODEL, 'batch_input_tokens')] + len(requests) * REVIEW_MAX[args.round] * table[('Anthropic', REVIEW_MODEL, 'batch_output_tokens')]
    already = review_spent(table)
    report = {'round': args.round, 'requests': len(requests), 'counted_input_tokens': tokens,
              'max_tokens': REVIEW_MAX[args.round], 'upper_bound_usd': round(bound, 2), 'spent_before_usd': round(already, 4),
              'cap_usd': args.cap, 'reader_prompt_sha256': hashlib.sha256(CHECK_SYSTEM.encode()).hexdigest()}
    json.dump(report, open(os.path.join(REVIEW_DIR, f'count-{args.round}.json'), 'w'), indent=1)
    print(json.dumps(report, indent=1))
    if args.count_only:
        return
    if args.cap is None or already + bound > args.cap:
        sys.exit(f'refused: spent ${already:.2f} + bound ${bound:.2f} exceeds the cap ${args.cap}')
    if not FAKE:
        head = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
        path = os.path.join(OUT, 'run-head-review.txt')
        if not os.path.isfile(path):
            open(path, 'w', encoding='utf-8').write(head + '\n')
        from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
        from anthropic.types.messages.batch_create_params import Request
        batch = client.messages.batches.create(requests=[Request(custom_id=k, params=MessageCreateParamsNonStreaming(**p)) for k, p in requests])
        batch_id = batch.id
    else:
        batch_id = 'fake-batch'
    open(os.path.join(REVIEW_DIR, f'batch-{args.round}.txt'), 'w', encoding='utf-8').write(batch_id + '\n')
    print(f'batch {args.round} created: {batch_id} ({len(requests)} requests)')


def cmd_review_collect(args):
    table = review_table()
    batch_id = open(os.path.join(REVIEW_DIR, f'batch-{args.round}.txt'), encoding='utf-8').read().strip()
    items = {question_key(i['question']): i for i in (json.loads(l) for l in open(os.path.join(OUT, 'draft-checked.jsonl'), encoding='utf-8'))}
    done = set()
    if os.path.isfile(machine_path()):
        done = {(r['question_key'], r['round']) for r in (json.loads(l) for l in open(machine_path(), encoding='utf-8'))}
    results = []
    if FAKE:
        keys = [question_key(i['question']) for i in review_targets(args.round)]
        results = [{'custom_id': k, 'type': 'succeeded', 'stop_reason': 'end_turn', 'text': '{"verdict": "ok", "reason": "fake"}',
                    'usage': {'input_tokens': 1000, 'output_tokens': 100}} for k in keys]
    else:
        client = review_client()
        while True:
            batch = client.messages.batches.retrieve(batch_id)
            if batch.processing_status == 'ended':
                break
            print(f'batch {batch_id}: {batch.processing_status}, processing {batch.request_counts.processing}', flush=True)
            time.sleep(60)
        for r in client.messages.batches.results(batch_id):
            row = {'custom_id': r.custom_id, 'type': r.result.type}
            if r.result.type == 'succeeded':
                msg = r.result.message
                row['stop_reason'] = msg.stop_reason
                row['text'] = ''.join(b.text for b in msg.content if b.type == 'text')
                u = msg.usage
                row['usage'] = {'input_tokens': (u.input_tokens or 0) + (getattr(u, 'cache_creation_input_tokens', 0) or 0) + (getattr(u, 'cache_read_input_tokens', 0) or 0),
                                'output_tokens': u.output_tokens or 0}
            results.append(row)
    usage_lines, verdicts, reasons, raw = [], [], [], []
    for r in results:
        key = r['custom_id']
        if key not in items or (key, args.round) in done:
            continue
        verdict, reason = 'unread', r['type']
        if r['type'] == 'succeeded':
            for unit, field in (('batch_input_tokens', 'input_tokens'), ('batch_output_tokens', 'output_tokens')):
                usage_lines.append({'step': REVIEW_STEP, 'provider': 'Anthropic', 'model': REVIEW_MODEL, 'unit': unit,
                                    'quantity': int(r['usage'][field]), 'reported_by': 'response'})
            if r.get('stop_reason') in ('max_tokens', 'refusal'):
                reason = r['stop_reason']
            else:
                try:
                    data = json.loads(r['text'])
                    if data.get('verdict') in ('ok', 'error'):
                        verdict, reason = data['verdict'], data.get('reason', '')
                    else:
                        reason = 'no verdict in reply'
                except ValueError:
                    reason = 'reply did not parse'
        raw.append({'question_key': key, 'result_type': r['type'], 'stop_reason': r.get('stop_reason')})
        verdicts.append({'question_key': key, 'type': item_kind(items[key]), 'round': args.round, 'model': REVIEW_MODEL, 'verdict': verdict})
        reasons.append({'question_key': key, 'round': args.round, 'reason': reason})
    with open(review_usage_path(), 'a', encoding='utf-8') as h:
        for line in usage_lines:
            h.write(json.dumps(line) + '\n')
    with open(machine_path(), 'a', encoding='utf-8') as h:
        for line in verdicts:
            h.write(json.dumps(line) + '\n')
    with open(os.path.join(REVIEW_DIR, 'machine-review-reasons.jsonl'), 'a', encoding='utf-8') as h:
        for line in reasons:
            h.write(json.dumps(line, ensure_ascii=False) + '\n')
    with open(os.path.join(REVIEW_DIR, f'round-{args.round}-results.jsonl'), 'a', encoding='utf-8') as h:
        for line in raw:
            h.write(json.dumps(line) + '\n')
    from collections import Counter
    print(json.dumps({'round': args.round, 'results': len(results), 'verdicts': dict(Counter(v['verdict'] for v in verdicts)),
                      'spend_usd': round(review_spent(table), 4)}, indent=1))


# ---------- commands ----------

def cmd_draft(args):
    corpus = Corpus()
    budget = Budget(args.budget)
    gate_paid('run-head.txt')
    os.makedirs(OUT, exist_ok=True)
    for kind in [k for k in TYPES if k != 'paraphrase'] + ['paraphrase']:
        for half in HALVES:
            draft_kind(corpus, budget, kind, half, 0)
    print(f'draft done; spend ${budget.total:.2f}. Next: the session runs `checks`.')


def cmd_redraft(args):
    if args.type not in TYPES:
        sys.exit(f'unknown type {args.type}; one of {", ".join(TYPES)}')
    attempt = 1 + sum(1 for a in (1, 2) if any(os.path.isfile(draft_file(args.type, h, a)) for h in HALVES))
    spot = os.path.isfile(os.path.join(OUT, 'spotcheck.json'))
    done_spot = os.path.isfile(os.path.join(OUT, f'redraft-{args.type}.spotcheck'))
    if attempt > 2 or (spot and done_spot) or (not spot and attempt > 1):
        sys.exit(f'{args.type}: its one redraft for this trigger was already made (G3-4)')
    corpus = Corpus()
    budget = Budget(args.budget)
    gate_paid('run-head.txt')
    for half in HALVES:
        draft_kind(corpus, budget, args.type, half, attempt)
    if spot:
        open(os.path.join(OUT, f'redraft-{args.type}.spotcheck'), 'w').write(f'attempt {attempt}\n')
        run_checks(corpus)
        spot_type(corpus, args.type)
    print(f'redraft {args.type} done; spend ${budget.total:.2f}')


def cmd_checks(_args):
    corpus = Corpus()
    kept, report, styles, short = run_checks(corpus)
    path = os.path.join(OUT, 'draft-checked.jsonl')
    digest = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    print(json.dumps({'kept': len(kept), 'per_type_half': report, 'citation_styles': sorted(styles),
                      'below_target': short, 'draft-checked sha256': digest, 'spend': round(spent(), 4)}, indent=1, ensure_ascii=False))


def cmd_spotcheck(args):
    spotcheck(Corpus(), args.n)


def main():
    parser = argparse.ArgumentParser(prog='golden_draft.py')
    sub = parser.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('draft')
    p.add_argument('--budget', type=float, default=CAP)
    p.set_defaults(fn=cmd_draft)
    p = sub.add_parser('checks')
    p.set_defaults(fn=cmd_checks)
    p = sub.add_parser('spotcheck')
    p.add_argument('--n', type=int, default=60)
    p.set_defaults(fn=cmd_spotcheck)
    p = sub.add_parser('redraft')
    p.add_argument('--type', required=True)
    p.add_argument('--budget', type=float, default=CAP)
    p.set_defaults(fn=cmd_redraft)
    p = sub.add_parser('review')
    p.add_argument('--round', type=int, required=True)
    p.add_argument('--cap', type=float)
    p.add_argument('--count-only', action='store_true')
    p.set_defaults(fn=cmd_review)
    p = sub.add_parser('review-collect')
    p.add_argument('--round', type=int, required=True)
    p.set_defaults(fn=cmd_review_collect)
    args = parser.parse_args()
    if os.path.basename(os.getcwd()) != 'myRAG' and not os.path.isdir('eval/golden/private'):
        sys.exit('run from the repository root')
    args.fn(args)


if __name__ == '__main__':
    main()
