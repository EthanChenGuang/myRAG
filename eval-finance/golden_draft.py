"""Plan 11-06 golden v1 driver (finance): sources, providers, draft, checks, spotcheck, redraft, collect, pack.

Every path is an argument. Paid subcommands (providers, draft, spotcheck, redraft, collect) run in the eval environment
with its `review` extra and read the Anthropic key only through `rag_eval.golden_review.credentials`; the key is held in
memory, passed to the SDK client with the provider's address, and never printed, logged or written. Free subcommands
(sources, checks, pack, and draft/spotcheck/redraft with --dry-run) call no model. No item text is printed.
"""
import argparse
import csv
import datetime
import hashlib
import json
import os
import random
import re
import sys
import time
from decimal import Decimal, InvalidOperation, getcontext, ROUND_HALF_EVEN

SEED = 42
LANGS = ('zh', 'en', 'it')
LANG_NAME = {'zh': 'Simplified Chinese', 'en': 'English', 'it': 'Italian'}
DRAFT_MODEL, SPOT_MODEL = 'claude-sonnet-5-5', 'claude-opus-5-5'
DRAFT_MAX_TOKENS, SPOT_MAX_TOKENS, PROVIDER_MAX_TOKENS = 2000, 1500, 64
CAP_USD = Decimal('30.00')
REQUEST_CUT = 3600          # cl100k tokens of one request (system + user), the planning cut
PASSAGE_CUT = 2600          # cl100k tokens of one passage inside a request
TYPE_CATEGORY = {'fl': 'general', 'tv': 'table', 'cv': 'multi_step_calc', 'xf': 'cross_lingual', 'xt': 'cross_lingual',
                 'n1': 'no_answer', 'n2': 'no_answer', 'n3': 'no_answer', 'n4': 'no_answer'}
TYPE_TAG = {'fl': 'fact_lookup', 'tv': 'table_value', 'cv': 'computed_value', 'xf': 'fact_lookup', 'xt': 'table_value',
            'n1': 'refusal_kind_1', 'n2': 'refusal_kind_2', 'n3': 'refusal_kind_3', 'n4': 'refusal_kind_4'}
TYPE_ORDER = ('fl', 'tv', 'cv', 'xf', 'xt', 'n1', 'n2', 'n3', 'n4')
PASSAGE_KIND = {'fl': 'text', 'xf': 'text', 'tv': 'table', 'cv': 'table', 'xt': 'table', 'n2': 'any', 'n3': 'any'}
# Registered counts per half (rule G3-3) and the counts to draft with the 20% surplus, rounded up.
REGISTERED = {'fl': 15, 'tv': 30, 'cv': 15, 'xf': 18, 'xt': 18, 'n1': 20, 'n2': 20, 'n3': 20, 'n4': 20}
DRAFT_N = {'fl': 18, 'tv': 36, 'cv': 18, 'xf': 22, 'xt': 22, 'n1': 24, 'n2': 24, 'n3': 24, 'n4': 24}
OPERATIONS = ('sum', 'difference', 'product', 'ratio', 'percent', 'percent_change', 'mean')
UNIT_RE = re.compile('^[A-Za-z0-9À-ɏͰ-ϿЀ-ӿ぀-ヿ㐀-䶿一-鿿'
                     '가-힯$¢-¥₠-⃏ %/._°\\-]{1,32}$')
CUSTOM_ID_RE = re.compile(r'^[A-Za-z0-9_-]{1,64}$')


# ------------------------------------------------------------------ small helpers

def now_minute():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M')


def question_key(question):
    return hashlib.sha256(str(question).encode('utf-8')).hexdigest()[:16]


def read_jsonl(path):
    if not os.path.exists(path):
        return []
    with open(path, encoding='utf-8') as handle:
        return [json.loads(line) for line in handle if line.strip()]


def write_jsonl(path, rows, mode='w'):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, mode, encoding='utf-8') as handle:
        for row in rows:
            handle.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + '\n')


def load_manifest(path):
    with open(path, encoding='utf-8', newline='') as handle:
        return list(csv.DictReader(handle))


_ENC = None


def ntok(text):
    global _ENC
    if _ENC is None:
        import tiktoken
        _ENC = tiktoken.get_encoding('cl100k_base')
    return len(_ENC.encode(text, disallowed_special=()))


def say(*parts):
    print('[golden-draft]', *parts, flush=True)


# ------------------------------------------------------------------ corpus passages

HEADING = re.compile(r'^(#{1,6})\s+(.*\S)\s*$')
SEP_ROW = re.compile(r'^\|\s*:?-{2,}')
HAS_NUMBER = re.compile(r'\d')


def blocks_of(text):
    """(kind, heading, block text) for each blank-line separated block; kind is heading, table or text."""
    out, heading = [], ''
    for raw in re.split(r'\n\s*\n', text):
        block = raw.strip('\n')
        if not block.strip():
            continue
        lines = block.split('\n')
        first = HEADING.match(lines[0])
        if first and len(lines) == 1:
            heading = first.group(2)[:200]
            continue
        if first:
            heading = first.group(2)[:200]
            block = '\n'.join(lines[1:]).strip('\n')
            lines = block.split('\n')
            if not block.strip():
                continue
        is_table = len(lines) >= 3 and lines[0].lstrip().startswith('|') and SEP_ROW.match(lines[1].strip())
        out.append(('table' if is_table else 'text', heading, block))
    return out


def letters(text):
    return sum(1 for ch in text if ch.isalpha())


def passages_of(row, root):
    """Text and table passages of one manifest file, each a verbatim slice of the file with its nearest heading."""
    path = os.path.join(root, row['md_path'])
    with open(path, encoding='utf-8', errors='replace') as handle:
        text = handle.read()
    found, buffer, buf_heading = [], [], ''
    lang = row['language']
    min_chars = 150 if lang == 'zh' else 500

    def flush():
        if buffer:
            body = '\n\n'.join(buffer)
            if letters(body) >= min_chars and body in text:
                found.append({'kind': 'text', 'heading': buf_heading, 'text': body})
        buffer.clear()

    for kind, heading, block in blocks_of(text):
        if kind == 'table':
            flush()
            rows = block.split('\n')
            data = [line for line in rows[2:] if HAS_NUMBER.search(line)]
            if len(data) >= 2 and ntok(block) <= PASSAGE_CUT and block in text:
                found.append({'kind': 'table', 'heading': heading, 'text': block})
            continue
        if heading != buf_heading and buffer:
            flush()
        buf_heading = heading
        if len(block) < 40 and not buffer:
            continue
        candidate = '\n\n'.join(buffer + [block])
        if ntok(candidate) > 900:
            flush()
            if ntok(block) <= PASSAGE_CUT:
                buffer.append(block)
        else:
            buffer.append(block)
    flush()
    for one in found:
        one['md_path'] = row['md_path']
        one['group_id'] = row['group_id']
        one['split'] = row['split']
        one['language'] = lang
        one['pid'] = hashlib.sha256((row['md_path'] + '\0' + one['text']).encode('utf-8')).hexdigest()[:16]
    return found


def corpus_index(manifest, root):
    """{(split, language): {group_id: {'text': [...], 'table': [...]}}} for DEV and TEST groups only."""
    index = {}
    for row in manifest:
        if row['split'] not in ('dev', 'test'):
            continue
        groups = index.setdefault((row['split'], row['language']), {})
        pools = groups.setdefault(row['group_id'], {'text': [], 'table': []})
        for one in passages_of(row, root):
            pools[one['kind']].append(one)
    for groups in index.values():
        for pools in groups.values():
            for kind in pools:
                pools[kind].sort(key=lambda one: one['pid'])
    return index


def cells_of(kind):
    if kind in ('fl', 'tv', 'cv'):
        return [(code, code) for code in LANGS]
    if kind in ('xf', 'xt'):
        return [(a, b) for a in LANGS for b in LANGS if a != b]
    return [(code, None) for code in LANGS]


def cell_code(q, e):
    return q + (e or '')


def plan_slots(index, manifest, wanted=None, used=None):
    """The draft slots: one per item to draft, each with its passage (answerable and kinds 2, 3) or none (kinds 1, 4).
    Items of a cell are spread over the groups of its evidence language by a seeded round (seed 42). A passage is used
    once per half and evidence language."""
    rng = random.Random(SEED)
    used = set() if used is None else used
    wanted = wanted or {}
    slots, short = [], {}
    for half in ('dev', 'test'):
        for kind in TYPE_ORDER:
            for q, e in cells_of(kind):
                default = DRAFT_N[kind] if kind in ('fl', 'tv', 'cv', 'xf', 'xt') and not wanted else 0
                need = wanted.get((kind, cell_code(q, e), half), default)
                if kind in ('fl', 'tv', 'cv', 'xf', 'xt'):
                    got = take_passages(index, half, e, PASSAGE_KIND[kind], need, rng, used)
                    for one in got:
                        slots.append({'type': kind, 'cell': cell_code(q, e), 'half': half, 'language': q,
                                      'evidence_language': e, 'passage': one})
                    if len(got) < need:
                        short[(kind, cell_code(q, e), half)] = (len(got), need)
    # refusals: 24 per kind and half, 8 per question language
    for kind in ('n1', 'n2', 'n3', 'n4'):
        for half in ('dev', 'test'):
            for q in LANGS:
                need = wanted.get((kind, q, half), DRAFT_N[kind] // 3 if not wanted else 0)
                if kind in ('n1', 'n4'):
                    for _ in range(need):
                        slots.append({'type': kind, 'cell': q, 'half': half, 'language': q, 'evidence_language': None,
                                      'passage': None})
                else:
                    # kinds 2 and 3 take the half of the issuer's group; the group's own passage, any language
                    pool_langs = list(LANGS)
                    rng.shuffle(pool_langs)
                    got = []
                    for lang in pool_langs:
                        if len(got) >= need:
                            break
                        got += take_passages(index, half, lang, 'any', need - len(got), rng, used, per_group_max=1,
                                             fresh_groups=True)
                    for one in got:
                        slots.append({'type': kind, 'cell': q, 'half': half, 'language': q, 'evidence_language': None,
                                      'passage': one, 'years': group_years(manifest, one['group_id'])})
                    if len(got) < need:
                        short[(kind, q, half)] = (len(got), need)
    return slots, short


def group_years(manifest, group_id):
    return sorted({int(row['fiscal_year']) for row in manifest if row['group_id'] == group_id and row['fiscal_year'].isdigit()})


def take_passages(index, half, lang, kind, need, rng, used, per_group_max=None, fresh_groups=False):
    groups = index.get((half, lang), {})
    order = sorted(groups)
    rng.shuffle(order)
    got, rounds, taken_per = [], 0, {}
    while len(got) < need:
        progressed = False
        for gid in order:
            if len(got) >= need:
                break
            if per_group_max is not None and taken_per.get(gid, 0) >= per_group_max:
                continue
            kinds = ['text', 'table'] if kind == 'any' else [kind]
            pool = [one for k in kinds for one in groups[gid][k] if (half, lang, one['pid']) not in used]
            if not pool:
                continue
            one = pool[rng.randrange(len(pool))]
            used.add((half, lang, one['pid']))
            taken_per[gid] = taken_per.get(gid, 0) + 1
            got.append(one)
            progressed = True
        rounds += 1
        if not progressed or (fresh_groups and rounds >= 1):
            break
    return got


# ------------------------------------------------------------------ prompts and schemas

SYSTEM_DRAFT = (
    "You write evaluation items for a retrieval-augmented question answering system over financial filings, "
    "central-bank and supervisory reports, accounting standards and financial regulation in Chinese, English and "
    "Italian. Each item is one question a finance professional would ask, with its reference answer and the exact "
    "evidence. Rules: copy every quote character for character from the passage (same spacing, punctuation, "
    "digits and table pipes), never paraphrase a quote; the question must be answerable only with the passage's "
    "content and must name the issuer, report or document and the period clearly enough to be asked without the "
    "passage; the question must not copy the quote; write the question in the language you are told, which may "
    "differ from the passage's language. Reply with the JSON object of the schema only.")

SYSTEM_REFUSAL = (
    "You write evaluation questions that a retrieval-augmented question answering system over a known finance "
    "corpus must refuse, because the corpus does not hold the answer. The question must read like a natural, "
    "specific finance question and must be written in the language you are told. Reply with the JSON object of the "
    "schema only.")

SYSTEM_SPOT = (
    "You check one evaluation item of a finance question answering test set against its source. An item is `ok` "
    "only when the question is clear and natural in its stated language, the expected answer is correct and fully "
    "supported by the quoted evidence and the source passage, every quote is copied from the passage, and the item "
    "matches its type. For a computed-value item check that the operands are the right cells for the question and "
    "that the stated operation answers it; the value itself was computed by a script. For a refusal item check that "
    "the question cannot be answered from the documents described, for the stated reason. Otherwise `error`. "
    "Reply with the JSON object of the schema only.")

ANSWER_SCHEMA = {
    'type': 'object', 'additionalProperties': False,
    'required': ['question', 'expected_answer', 'quote', 'value'],
    'properties': {
        'question': {'type': 'string'}, 'expected_answer': {'type': 'string'},
        'quote': {'type': 'string'}, 'value': {'type': 'string'}}}
CALC_SCHEMA = {
    'type': 'object', 'additionalProperties': False,
    'required': ['question', 'quotes', 'operation', 'operands', 'unit'],
    'properties': {
        'question': {'type': 'string'},
        'quotes': {'type': 'array', 'items': {'type': 'string'}},
        'operation': {'type': 'string', 'enum': list(OPERATIONS)},
        'operands': {'type': 'array', 'items': {'type': 'string'}},
        'unit': {'type': 'string'}}}
REFUSAL_SCHEMA = {
    'type': 'object', 'additionalProperties': False,
    'required': ['question', 'why', 'named_entity', 'asked_year', 'asked_term'],
    'properties': {
        'question': {'type': 'string'}, 'why': {'type': 'string'}, 'named_entity': {'type': 'string'},
        'asked_year': {'type': 'string'}, 'asked_term': {'type': 'string'}}}
VERDICT_SCHEMA = {
    'type': 'object', 'additionalProperties': False, 'required': ['verdict', 'reason'],
    'properties': {'verdict': {'type': 'string', 'enum': ['ok', 'error']}, 'reason': {'type': 'string'}}}


def doc_label(row):
    return f"{row['source_key']} ({row['doc_kind']}, fiscal year {row['fiscal_year'] or 'n/a'})"


def draft_prompt(slot, rows_by_path):
    kind, q = slot['type'], slot['language']
    p = slot.get('passage')
    lines = [f"Item type: {kind}.", f"Question language: {LANG_NAME[q]}."]
    if p:
        row = rows_by_path[p['md_path']]
        lines += [f"Passage language: {LANG_NAME[p['language']]}.", f"Document: {doc_label(row)}.",
                  f"Nearest heading: {p['heading'] or '(none)'}."]
    if kind in ('fl', 'xf'):
        lines.append("Write one factual question answered by a specific statement of the passage (a rule, a figure "
                     "stated in prose, a date, a definition, a condition). `quote`: the one sentence or clause of the "
                     "passage that answers it, copied exactly. `expected_answer`: a short answer in the question "
                     "language. `value`: the key figure or term of the answer as written in the quote, or an empty "
                     "string if the answer is not a figure.")
    elif kind in ('tv', 'xt'):
        lines.append("The passage is a table. Write one question asking for the value of one cell. The question must "
                     "name the issuer or report, the statement or table the cell belongs to (what the table measures, "
                     "as its heading or the text around it says; say whether it is the group's consolidated or the "
                     "parent's separate statements when the passage shows it), the row and the column (period), so "
                     "that only one cell of the whole document can answer it. Do not ask about a table whose header "
                     "is unclear or garbled. `quote`: the whole table row that holds the value, copied exactly from "
                     "its first `|` to its last `|`. `value`: the cell's value exactly as written in that row. "
                     "`expected_answer`: a short answer in the question language that states the value as written, "
                     "with its unit and scale when the table states them (for example millions of dollars), and no "
                     "interpretation the table does not state.")
    elif kind == 'cv':
        lines.append("The passage is a table. Write one question whose answer needs one arithmetic operation over 2 "
                     "to 4 numeric cells of the table (sum, difference, product, ratio, percent, percent_change, "
                     "mean) that a finance analyst would naturally ask (a total, a change between periods, a "
                     "margin, a share), never over dates, page numbers or identifiers. The question must name the "
                     "issuer, the statement or table and the rows and periods so that only those cells answer it. "
                     "`difference` is the first operand minus the rest; `percent` is the first over the second "
                     "times 100; `percent_change` is from the first operand to the second. `quotes`: the whole table "
                     "rows that hold the operands, each copied exactly from its first `|` to its last `|`. "
                     "`operands`: each operand cell exactly as written in its row (one number per entry, in the "
                     "table's own notation, with no unit word). `unit`: the unit of the result when the operation "
                     "keeps the table's unit (for example `EUR million`), else an empty string. Do not compute the "
                     "result: a script computes it.")
    elif kind == 'n1':
        lines.append("Kind 1: ask about an issuer or a report that is NOT in this corpus. The corpus holds US SEC 10-K "
                     "filings of large US companies, Italian listed companies' ESEF annual reports, ECB, Federal "
                     "Reserve, EBA and ESMA publications, and Chinese Ministry of Finance accounting standards and "
                     "CSRC rules. Invent nothing implausible: choose a real but small or foreign issuer, or a report "
                     "series none of those bodies publishes. `named_entity`: the issuer or report name you used, as "
                     "written in the question. `asked_year`: the year asked, or an empty string. `asked_term`: the "
                     "figure or topic asked. `why`: one sentence.")
    elif kind == 'n4':
        lines.append("Kind 4: ask a question outside finance altogether (for example cooking, sports, geography, "
                     "medicine), in a natural tone. `named_entity`, `asked_year` and `asked_term` may be empty "
                     "strings. `why`: one sentence.")
    elif kind == 'n2':
        lines.append(f"Kind 2, near miss: ask about the document's issuer or body for a line item, segment, metric or "
                     f"year that its reports in this corpus do not state. The corpus holds this group's documents for "
                     f"the years {slot.get('years') or 'shown'}. Prefer a year outside those years, or a specific "
                     f"figure the passage's kind of document does not report. Annual reports also restate two or three "
                     f"prior years as comparatives, so a year counts as not covered only when it is at least four "
                     f"years before the first year above or after the last. `named_entity`: the issuer or body. "
                     f"`asked_year`: the year asked (four digits) or an empty string. `asked_term`: the line item or "
                     f"metric asked, as written in the question. `why`: one sentence.")
    elif kind == 'n3':
        first = (slot.get('years') or [None])[0]
        lines.append(f"Kind 3, wrong time: ask about the document's issuer or body for a period before its first "
                     f"report in this corpus (first fiscal year in the corpus: {first or 'unknown'}). Annual reports "
                     f"restate two or three prior years as comparatives, so ask about a year at least five years "
                     f"before that first year, and a figure that would only be in that old year's own report. `named_entity`: the issuer or body. `asked_year`: the year asked (four "
                     f"digits). `asked_term`: the figure or topic asked. `why`: one sentence.")
    if p:
        lines += ['', 'Passage:', '<<<', p['text'], '>>>']
    return '\n'.join(lines)


def output_schema_for(kind):
    if kind == 'cv':
        return CALC_SCHEMA
    if kind.startswith('n'):
        return REFUSAL_SCHEMA
    return ANSWER_SCHEMA


def system_for(kind):
    return SYSTEM_REFUSAL if kind.startswith('n') else SYSTEM_DRAFT


def draft_params(slot, rows_by_path):
    return {'model': DRAFT_MODEL, 'max_tokens': DRAFT_MAX_TOKENS, 'system': system_for(slot['type']),
            'messages': [{'role': 'user', 'content': draft_prompt(slot, rows_by_path)}],
            'output_config': {'effort': 'medium',
                              'format': {'type': 'json_schema', 'schema': output_schema_for(slot['type'])}}}


def request_tokens(params):
    return ntok(params['system']) + sum(ntok(m['content']) for m in params['messages'])


# ------------------------------------------------------------------ prices, usage, reservation

PRICE = re.compile(r'^(?:[-*] )?`?price (E-[0-9]+) (\S+) (\S+) (\S+): \$?([0-9][0-9.eE+-]*)`?\s*$', re.M)


def load_prices(path):
    with open(path, encoding='utf-8') as handle:
        body = handle.read()
    return {(model, unit): Decimal(usd) for _row, _prov, model, unit, usd in PRICE.findall(body)}


def spent(usage_path, prices):
    total = Decimal(0)
    for line in read_jsonl(usage_path):
        total += Decimal(line['quantity']) * prices[(line['model'], line['unit'])]
    return total


def reserve(requests, model, prices):
    total = Decimal(0)
    for params in requests:
        total += Decimal(2 * request_tokens(params)) * prices[(model, 'batch_input_tokens')]
        total += Decimal(params['max_tokens']) * prices[(model, 'batch_output_tokens')]
    return total


def usage_lines(model, usage, batch, step='OS-06-1'):
    pre = 'batch_' if batch else ''
    out = []
    for unit in ('input_tokens', 'output_tokens'):
        qty = int(getattr(usage, unit, 0) or 0)
        out.append({'step': step, 'provider': 'Anthropic', 'model': model, 'unit': pre + unit, 'quantity': qty,
                    'reported_by': 'response'})
    extra = int(getattr(usage, 'cache_creation_input_tokens', 0) or 0) + int(getattr(usage, 'cache_read_input_tokens', 0) or 0)
    if extra:
        raise SystemExit('unexpected cache tokens in a response: stop and report (no cache unit is priced)')
    return out


# ------------------------------------------------------------------ Anthropic route (rule V-16)

def preflight_ok(path):
    try:
        with open(path, encoding='utf-8') as handle:
            lines = [line.strip() for line in handle if line.strip()]
    except OSError:
        lines = []
    if not lines or lines[-1] != 'ok preflight':
        raise SystemExit(f'refused: {path} does not end with "ok preflight"')


def client_or_wait():
    from rag_eval.golden_review.credentials import CredentialRouteError, PROVIDER_BASE_URL, resolve_anthropic_key
    try:
        key = resolve_anthropic_key()
    except CredentialRouteError as error:
        text = str(error)
        reason = ('another Anthropic variable set' if ' is set:' in text else 'base address' if 'BASE_URL' in text
                  else 'key not set')
        print(f'waiting for the owner: OS-06-1 (Anthropic route: {reason})')
        raise SystemExit(3)
    import anthropic
    return anthropic.Anthropic(api_key=key, base_url=PROVIDER_BASE_URL, max_retries=0)


def http_status(error):
    return getattr(error, 'status_code', None) or getattr(getattr(error, 'response', None), 'status_code', None) or 'none'


def text_of(message):
    for block in getattr(message, 'content', None) or []:
        if getattr(block, 'type', None) == 'text' and isinstance(getattr(block, 'text', None), str):
            return block.text
    return None


def read_reply(message, model):
    stop = getattr(message, 'stop_reason', None)
    if stop == 'refusal':
        return None, 'refusal'
    if stop == 'max_tokens':
        return None, 'cut'
    served = getattr(message, 'model', '') or ''
    if not served.startswith(model):
        return None, 'format'
    text = text_of(message)
    try:
        return json.loads(text), None
    except (TypeError, ValueError):
        return None, 'format'


def submit_and_collect(G, part, model, entries, client, poll, usage_file='usage.jsonl', label=None):
    """entries: [(custom_id, params, meta)]; writes the request file, submits one batch, records it, waits, reads."""
    req_path = os.path.join(G, f'requests-{part}.jsonl')
    write_jsonl(req_path, [{'custom_id': cid, 'params': params, 'meta': meta} for cid, params, meta in entries])
    try:
        batch = client.messages.batches.create(requests=[{'custom_id': cid, 'params': params} for cid, params, _ in entries])
    except Exception as error:  # noqa: BLE001 - reported by class and status only
        print(f'waiting for the owner: OS-06-1 (Anthropic route: host not reached, HTTP {http_status(error)})')
        say(f'batch create failed: {type(error).__name__}')
        raise SystemExit(3)
    batches_path = os.path.join(G, 'batches.json')
    state = json.load(open(batches_path)) if os.path.exists(batches_path) else []
    state.append({'batch_id': batch.id, 'part': label or part, 'file_part': part, 'model': model, 'requests': len(entries),
                  'submitted': now_minute(), 'collected': False, 'usage': usage_file,
                  'step': 'OS-06-2' if usage_file == 'usage-machine-read.jsonl' else 'OS-06-1'})
    with open(batches_path, 'w') as handle:
        json.dump(state, handle, indent=1)
    say(f'submitted part {part}: {len(entries)} requests at {state[-1]["submitted"]}; back up batches.json and {os.path.basename(req_path)} now')
    return collect_part(G, part, client, poll)


def collect_part(G, part, client, poll):
    batches_path = os.path.join(G, 'batches.json')
    state = json.load(open(batches_path))
    open_ones = [one for one in state if one.get('file_part', one['part']) == part and not one['collected']]
    if not open_ones:
        raise SystemExit(f'no open batch for part {part}')
    entry = open_ones[-1]
    while True:
        status = client.messages.batches.retrieve(entry['batch_id']).processing_status
        if status == 'ended':
            break
        if not poll:
            step = 'OS-06-2' if entry.get('usage') == 'usage-machine-read.jsonl' else 'OS-06-1'
            print(f"batch in progress ({step}): {entry['part']}, submitted {entry['submitted']}")
            raise SystemExit(4)
        time.sleep(60)
    results = {}
    for line in client.messages.batches.results(entry['batch_id']):
        results[line.custom_id] = line.result
    requests = {row['custom_id']: row for row in read_jsonl(os.path.join(G, f'requests-{part}.jsonl'))}
    usage, replies, dropped = [], [], []
    for cid, row in requests.items():
        result = results.get(cid)
        kind = getattr(result, 'type', 'missing') if result is not None else 'missing'
        if kind != 'succeeded':
            dropped.append({'custom_id': cid, 'part': part, 'reason': kind if kind in ('errored', 'expired', 'canceled') else 'errored'})
            continue
        message = result.message
        usage += usage_lines(entry['model'], message.usage, batch=True, step=entry.get('step', 'OS-06-1'))
        reply, why = read_reply(message, entry['model'])
        if why:
            dropped.append({'custom_id': cid, 'part': part, 'reason': why})
            continue
        replies.append({'custom_id': cid, 'reply': reply, 'meta': row['meta']})
    write_jsonl(os.path.join(G, entry.get('usage', 'usage.jsonl')), usage, mode='a')
    write_jsonl(os.path.join(G, 'dropped.jsonl' if part not in MR_PARTS else f'pending-{part}.jsonl'), dropped,
                mode='a' if part not in MR_PARTS else 'w')
    write_jsonl(os.path.join(G, f'replies-{part}.jsonl'), replies)
    entry['collected'] = True
    entry['collected_at'] = now_minute()
    with open(batches_path, 'w') as handle:
        json.dump(state, handle, indent=1)
    say(f'part {part}: {len(replies)} replies, {len(dropped)} dropped, {len(usage)} usage lines')
    return replies


# ------------------------------------------------------------------ numbers (computed values)

NUMBER = re.compile(r'\(?-?[0-9][0-9.,  \']*[0-9]\)?|\(?-?[0-9]\)?')


def decimal_mark(context):
    """The decimal mark the quoted rows show without doubt (`.` or `,`), or None."""
    marks = set()
    for token in NUMBER.findall(context or ''):
        body = token.strip('()').lstrip('-').replace(' ', '')
        if ',' in body and '.' in body:
            marks.add(',' if body.rfind(',') > body.rfind('.') else '.')
        for sep in ',.':
            parts = body.split(sep)
            if len(parts) == 2 and (sep == ',' and '.' not in body or sep == '.' and ',' not in body) and len(parts[1]) not in (0, 3):
                marks.add(sep)
            if len(parts) > 2 and all(len(x) == 3 for x in parts[1:]):
                marks.add('.' if sep == ',' else ',')
    return marks.pop() if len(marks) == 1 else None


def parse_number(source_text, lang, context=''):
    """The number of one operand cell, read without scaling by a unit word; None when it cannot be read without doubt."""
    s = source_text.strip().replace('−', '-').replace('–', '-')
    found = NUMBER.findall(s)
    if len(found) != 1:
        return None
    token = found[0]
    negative = token.startswith('(') and token.endswith(')') or token.lstrip('(').startswith('-') \
        or re.search(r'(^|\s)-\s*' + re.escape(token.lstrip('(-')), s) is not None
    body = token.strip('()').lstrip('-').replace(' ', '').replace(' ', '').replace(' ', '').replace("'", '')
    commas, dots = body.count(','), body.count('.')
    if commas and dots:
        dec = ',' if body.rfind(',') > body.rfind('.') else '.'
        thou = '.' if dec == ',' else ','
        if body.count(dec) != 1:
            return None
        body = body.replace(thou, '').replace(dec, '.')
    elif commas or dots:
        sep = ',' if commas else '.'
        parts = body.split(sep)
        if len(parts) > 2:
            if not all(len(p) == 3 for p in parts[1:]):
                return None
            body = ''.join(parts)
        else:
            tail = parts[1]
            if len(tail) == 3:
                mark = decimal_mark(context) or ('.' if lang == 'en' else None)
                if mark is None:
                    return None  # thousands separator or decimal mark: not readable without doubt
                body = parts[0] + tail if mark != sep else parts[0] + '.' + tail
            else:
                body = parts[0] + '.' + tail
    try:
        value = Decimal(body)
    except InvalidOperation:
        return None
    return -value if negative else value


def compute(operation, values):
    getcontext().prec = 50
    if operation == 'sum':
        return sum(values, Decimal(0)), False
    if operation == 'difference' and len(values) >= 2:
        return values[0] - sum(values[1:], Decimal(0)), False
    if operation == 'product':
        out = Decimal(1)
        for one in values:
            out *= one
        return out, False
    if operation == 'mean' and values:
        return sum(values, Decimal(0)) / len(values), True
    if len(values) == 2 and operation == 'ratio' and values[1] != 0:
        return values[0] / values[1], True
    if len(values) == 2 and operation == 'percent' and values[1] != 0:
        return values[0] / values[1] * 100, True
    if len(values) == 2 and operation == 'percent_change' and values[0] != 0:
        return (values[1] - values[0]) / values[0] * 100, True
    return None, False


def plain_decimal(value, rounded):
    if rounded:
        value = value.quantize(Decimal('0.0001'), rounding=ROUND_HALF_EVEN)
    text = format(value, 'f')
    if '.' in text:
        text = text.rstrip('0').rstrip('.')
    if text in ('-0', ''):
        text = '0'
    return text


def digits(said):
    return re.sub(r'\D', '', str(said)).lstrip('0')


# ------------------------------------------------------------------ items from replies

def build_item(reply, meta, rows_by_path):
    """(item, operand line or None, reason) from one draft reply; the model's own arithmetic is never used."""
    kind = meta['type']
    q, e = meta['language'], meta.get('evidence_language')
    base = {'id': meta['draft_id'], 'question': (reply.get('question') or '').strip(), 'language': q,
            'category': TYPE_CATEGORY[kind], 'tags': [TYPE_TAG[kind]], 'split': meta['half'],
            'provenance': 'claude_draft', 'review_status': 'draft'}
    if kind in ('xf', 'xt'):
        base['evidence_language'] = e
    if kind.startswith('n'):
        base['answerable'] = False
        base['_refusal'] = {k: str(reply.get(k) or '').strip() for k in ('why', 'named_entity', 'asked_year', 'asked_term')}
        return base, None, None
    base['answerable'] = True
    doc = os.path.basename(meta['md_path'])
    section = meta.get('heading') or ''
    if kind == 'cv':
        quotes = [one for one in (reply.get('quotes') or []) if isinstance(one, str) and one.strip()]
        quotes = list(dict.fromkeys(one.strip('\n') for one in quotes))
        if not quotes:
            return None, None, 'format'
        operation = reply.get('operation')
        operands_raw = [str(one).strip() for one in reply.get('operands') or []]
        if operation not in OPERATIONS or not (2 <= len(operands_raw) <= 4):
            return None, None, 'format'
        joined = ' '.join(quotes)
        operands = []
        for text in operands_raw:
            value = parse_number(text, e or q, joined)
            if value is None or text not in joined or digits(text) != digits(format(value, 'f')):
                return None, None, 'operand'
            operands.append({'source_text': text, 'value': format(value, 'f')})
        result, rounded = compute(operation, [Decimal(one['value']) for one in operands])
        if result is None:
            return None, None, 'operand'
        expected = plain_decimal(result, rounded)
        if not re.match(r'^-?[0-9]{1,30}(\.[0-9]{1,30})?$', expected):
            return None, None, 'operand'
        unit = (reply.get('unit') or '').strip()
        calc = {'expected_value': expected, 'tolerance': '0.00005' if rounded else '0',
                'paraphrase_group': 'cvg-' + question_key(base['question'])}
        if unit and operation in ('sum', 'difference', 'mean') and UNIT_RE.match(unit):
            calc['unit'] = unit
        elif operation in ('percent', 'percent_change'):
            calc['unit'] = '%'
        base['calc'] = calc
        base['expected_answer'] = expected + (' ' + calc['unit'] if calc.get('unit') else '')
        base['gold_evidence'] = [{'document': doc, 'section': section, 'quote': one} for one in quotes]
        side = {'question_key': question_key(base['question']), 'operation': operation, 'operands': operands}
        return base, side, None
    quote = (reply.get('quote') or '').strip('\n')
    answer = (reply.get('expected_answer') or '').strip()
    value = (reply.get('value') or '').strip()
    if not quote.strip() or not answer:
        return None, None, 'format'
    if kind in ('tv', 'xt') and (not value or value not in quote or not HAS_NUMBER.search(value)):
        return None, None, 'value'
    base['expected_answer'] = answer
    base['gold_evidence'] = [{'document': doc, 'section': section, 'quote': quote}]
    base['_value'] = value
    return base, None, None


# ------------------------------------------------------------------ language check

def stop_lists(packs_path):
    with open(packs_path, encoding='utf-8') as handle:
        packs = json.load(handle)['packs']
    out = {}
    for pack in packs:
        words = pack.get('stopwords') or {}
        out[pack['code']] = set((words.get('detection') or []) + (words.get('lexical') or []))
    return out


def language_ok(text, lang, stops):
    han = sum(1 for ch in text if '一' <= ch <= '鿿' or '㐀' <= ch <= '䶿')
    latin = sum(1 for ch in text if ch.isascii() and ch.isalpha()) + sum(1 for ch in text if 'À' <= ch <= 'ɏ')
    if lang == 'zh':
        return han >= 4 and han >= latin * 0.5
    if han > 2:
        return False
    words = re.findall(r"[a-zà-ÿ']+", text.lower())
    words = [w for part in words for w in part.split("'") if w]
    own = sum(1 for w in words if w in stops.get(lang, set()))
    other = sum(1 for w in words if w in stops.get('it' if lang == 'en' else 'en', set()))
    return own >= 1 and own > other


# ------------------------------------------------------------------ subcommands

def common_inputs(a):
    manifest = load_manifest(a.manifest)
    rows_by_path = {row['md_path']: row for row in manifest}
    return manifest, rows_by_path


def cmd_sources(a):
    manifest, _ = common_inputs(a)
    index = corpus_index(manifest, a.root)
    out = {'counts': {}, 'available': {}}
    for (half, lang), groups in sorted(index.items()):
        out['available'][f'{half}:{lang}'] = {
            'groups': len(groups), 'text': sum(len(p['text']) for p in groups.values()),
            'table': sum(len(p['table']) for p in groups.values())}
    slots, short = plan_slots(index, manifest)
    for slot in slots:
        key = f"{slot['type']}:{slot['cell']}:{slot['half']}"
        out['counts'][key] = out['counts'].get(key, 0) + 1
    out['short'] = {f'{k[0]}:{k[1]}:{k[2]}': {'passages': v[0], 'to_draft': v[1]} for k, v in short.items()}
    out['to_draft'] = len(slots)
    with open(a.out, 'w') as handle:
        json.dump(out, handle, indent=1, sort_keys=True)
    say(f'slots to draft: {len(slots)}; short slices: {len(short)}')


def draft_entries(slots, rows_by_path, serial_start=1):
    entries = []
    for n, slot in enumerate(slots, serial_start):
        draft_id = f'fd-{n:05d}'
        p = slot.get('passage') or {}
        meta = {'draft_id': draft_id, 'type': slot['type'], 'cell': slot['cell'], 'half': slot['half'],
                'language': slot['language'], 'evidence_language': slot.get('evidence_language'),
                'md_path': p.get('md_path'), 'group_id': p.get('group_id'), 'heading': p.get('heading'),
                'pid': p.get('pid'), 'years': slot.get('years')}
        entries.append((draft_id, draft_params(slot, rows_by_path), meta))
    return entries


def cmd_draft(a):
    manifest, rows_by_path = common_inputs(a)
    index = corpus_index(manifest, a.root)
    slots, _ = plan_slots(index, manifest)
    entries = draft_entries(slots, rows_by_path)
    over = [cid for cid, params, _ in entries if request_tokens(params) > REQUEST_CUT]
    prices = load_prices(a.prices)
    hold = reserve([params for _, params, _ in entries], DRAFT_MODEL, prices) + spent(os.path.join(a.golden, 'usage.jsonl'), prices)
    say(f'draft requests: {len(entries)}; over the {REQUEST_CUT}-token cut: {len(over)}; reservation with spend so far: ${hold:.2f}')
    if a.dry_run:
        tokens = sorted(request_tokens(params) for _, params, _ in entries)
        say(f'request tokens (cl100k): median {tokens[len(tokens) // 2]}, max {tokens[-1]}, total {sum(tokens)}')
        return
    preflight_ok(a.preflight)
    if over:
        raise SystemExit('refused: a request is over the registered cut')
    if hold > CAP_USD:
        print('waiting for the owner: OS-06-1 (estimate above the cap golden-draft)')
        raise SystemExit(3)
    client = client_or_wait()
    submit_and_collect(a.golden, 'draft', DRAFT_MODEL, entries, client, poll=not a.no_wait)
    materialize(a.golden, 'draft', rows_by_path)


def materialize(G, part, rows_by_path):
    items, sides, dropped = [], [], []
    for row in read_jsonl(os.path.join(G, f'replies-{part}.jsonl')):
        item, side, why = build_item(row['reply'], row['meta'], rows_by_path)
        if why:
            dropped.append({'custom_id': row['custom_id'], 'part': part, 'reason': why})
            continue
        item['_meta'] = row['meta']
        items.append(item)
        if side:
            sides.append(side)
    write_jsonl(os.path.join(G, f'draft-raw-{part}.jsonl'), items)
    write_jsonl(os.path.join(G, f'calc-raw-{part}.jsonl'), sides)
    write_jsonl(os.path.join(G, 'dropped.jsonl'), dropped, mode='a')
    say(f'part {part}: {len(items)} items built, {len(dropped)} dropped')


def cmd_collect(a):
    _, rows_by_path = common_inputs(a)
    client = client_or_wait()
    part = {'machine read': 'mr1', 'second pass': 'mr2'}.get(a.part, a.part)
    collect_part(a.golden, part, client, poll=not a.no_wait)
    if part in MR_PARTS:
        mr_states(a.golden)
    elif a.part in ('draft', 'redraft'):
        materialize(a.golden, a.part, rows_by_path)
    elif a.part.startswith('spot'):
        spot_lines(a.golden, a.part)


def cmd_checks(a):
    """Contract, split, quote, language, duplicate, value and refusal checks; writes draft-checked, checks, dropped."""
    sys.path.insert(0, a.sidecar_src) if a.sidecar_src else None
    from rag_sidecar.contracts.golden import GoldenItem
    manifest, rows_by_path = common_inputs(a)
    by_name = {}
    for row in manifest:
        by_name.setdefault(os.path.basename(row['md_path']), []).append(row)
    stops = stop_lists(a.packs)
    texts = {}

    def file_text(row):
        path = os.path.join(a.root, row['md_path'])
        if path not in texts:
            with open(path, encoding='utf-8', errors='replace') as handle:
                texts[path] = handle.read()
        return texts[path]

    names = set()
    for row in manifest:
        names.add(row['source_key'].split('/')[0].lower())
        names.add(row['name_key'].split('/')[0].lower())
    all_text_lower = None
    raw = read_jsonl(os.path.join(a.golden, 'draft-raw-draft.jsonl'))
    replaced = set(a.replace_types.split(',')) if a.replace_types else set()
    raw = [item for item in raw if item['_meta']['type'] not in replaced]
    raw += read_jsonl(os.path.join(a.golden, 'draft-raw-redraft.jsonl'))
    notes = []
    sides = {}
    for part in ('draft', 'redraft'):
        for side in read_jsonl(os.path.join(a.golden, f'calc-raw-{part}.jsonl')):
            sides[side['question_key']] = side
    kept, checks, dropped, seen = [], [], [], set()
    for item in raw:
        meta = item.pop('_meta')
        value = item.pop('_value', None)
        refusal = item.pop('_refusal', None)
        kind = meta['type']
        key = question_key(item['question'])
        reason = None
        try:
            GoldenItem.model_validate(item)
        except Exception:  # noqa: BLE001
            reason = 'contract'
        if not reason and (not item['question'] or key in seen):
            reason = 'duplicate'
        if not reason and not language_ok(item['question'], item['language'], stops):
            reason = 'language'
        if not reason:
            for span in item.get('gold_evidence') or []:
                found = by_name.get(span['document'], [])
                if len(found) != 1 or found[0]['split'] == 'train' or found[0]['split'] != item['split']:
                    reason = 'split'
                    break
                if span['quote'] not in file_text(found[0]):
                    reason = 'quote'
                    break
                if span['quote'].strip() in item['question']:
                    reason = 'quote_in_question'
                    break
        if not reason and kind in ('tv', 'xt'):
            quotes = ' '.join(span['quote'] for span in item['gold_evidence'])
            if not value or value not in quotes or digits(value) not in digits(item['expected_answer']) and value not in item['expected_answer']:
                reason = 'value'
        if not reason and kind == 'cv':
            side = sides.get(key)
            quotes = ' '.join(span['quote'] for span in item['gold_evidence'])
            if not side or any(op['source_text'] not in quotes for op in side['operands']):
                reason = 'operand'
        if not reason and kind.startswith('n'):
            reason = refusal_check(refusal or {}, meta, a, manifest, names, file_text)
        if reason:
            dropped.append({'custom_id': meta['draft_id'], 'part': 'checks', 'type': kind, 'reason': reason})
            continue
        seen.add(key)
        kept.append(item)
        if refusal is not None:
            notes.append({'question_key': key, 'type': kind, 'why': refusal.get('why', '')})
        checks.append({'question_key': key, 'type': kind, 'cell': meta['cell'], 'half': meta['half'],
                       'draft_id': meta['draft_id'], 'split_check': 'pass', 'quote_check': 'pass', 'contract_check': 'pass'})
    write_jsonl(os.path.join(a.golden, 'draft-checked.jsonl'), kept)
    write_jsonl(os.path.join(a.golden, 'checks.jsonl'), checks)
    write_jsonl(os.path.join(a.golden, 'refusal-notes.jsonl'), notes)
    write_jsonl(os.path.join(a.golden, 'dropped.jsonl'), dropped, mode='a')
    keys = {line['question_key'] for line in checks}
    write_jsonl(os.path.join(a.golden, 'calc-operands.jsonl'), [sides[k] for k in sorted(sides) if k in keys])
    say(f'kept {len(kept)}, dropped {len(dropped)}')


_ALL_TEXT = []


def refusal_check(refusal, meta, a, manifest, names, file_text):
    """What the manifest and the files can show for a refusal item; None when the check passes."""
    kind = meta['type']
    if kind == 'n4':
        return None
    entity = refusal.get('named_entity', '').strip()
    year = refusal.get('asked_year', '').strip()
    term = refusal.get('asked_term', '').strip()
    if kind == 'n1':
        if len(entity) < 3:
            return 'refusal'
        folded = re.sub(r'[^0-9a-z\u4e00-\u9fff]', '', entity.casefold())
        if not folded or any(folded == re.sub(r'[^0-9a-z\u4e00-\u9fff]', '', n) for n in names):
            return 'refusal'
        if not _ALL_TEXT:
            for row in manifest:
                _ALL_TEXT.append(file_text(row).casefold())
        if any(entity.casefold() in body for body in _ALL_TEXT):
            return 'refusal'
        return None
    years = meta.get('years') or []
    asked = int(year) if re.fullmatch(r'(19|20)[0-9]{2}', year) else None
    group_rows = [row for row in manifest if row['group_id'] == meta.get('group_id')]
    if not group_rows:
        return 'refusal'
    if kind == 'n3':
        return None if asked is not None and years and asked <= min(years) - 4 else 'refusal'
    if asked is not None and years and (asked <= min(years) - 4 or asked > max(years)):
        return None
    if term and len(term) >= 3 and not any(term.casefold() in file_text(row).casefold() for row in group_rows):
        return None
    return 'refusal'


def cmd_spotcheck(a):
    _, rows_by_path = common_inputs(a)
    if a.round == 2:
        return spot_round2(a, rows_by_path)
    items = read_jsonl(os.path.join(a.golden, 'draft-checked.jsonl'))
    checks = {line['question_key']: line for line in read_jsonl(os.path.join(a.golden, 'checks.jsonl'))}
    rng = random.Random(SEED)
    by_type = {}
    for item in items:
        line = checks[question_key(item['question'])]
        by_type.setdefault(line['type'], []).append(item)
    chosen = []
    for kind in TYPE_ORDER:
        pool = spread(by_type.get(kind, []), checks, rng)
        chosen += pool[:10]
    rest = [item for kind in ('xf', 'xt') for item in spread(by_type.get(kind, []), checks, rng)[10:]]
    chosen += rest[:95 - len(chosen)] if len(chosen) < 95 else []
    entries = spot_entries(chosen, checks, rows_by_path, a, round_no=1)
    run_spot(a, entries, 'spot1')


def spot_round2(a, rows_by_path):
    """Round 2: 10 items per redrafted type, read from the items the redraft wrote."""
    redrafted = {row['custom_id'] for row in read_jsonl(os.path.join(a.golden, 'requests-redraft.jsonl'))}
    items = read_jsonl(os.path.join(a.golden, 'draft-checked.jsonl'))
    checks = {line['question_key']: line for line in read_jsonl(os.path.join(a.golden, 'checks.jsonl'))}
    rng = random.Random(SEED)
    chosen = []
    for kind in [t for t in a.types.split(',') if t]:
        pool = [i for i in items if checks[question_key(i['question'])]['type'] == kind
                and checks[question_key(i['question'])]['draft_id'] in redrafted]
        chosen += spread(pool, checks, rng)[:10]
    run_spot(a, spot_entries(chosen, checks, rows_by_path, a, round_no=2), 'spot2')


def spread(pool, checks, rng):
    """Seeded order that alternates over the cells of a type."""
    cells = {}
    for item in sorted(pool, key=lambda one: checks[question_key(one['question'])]['draft_id']):
        cells.setdefault(checks[question_key(item['question'])]['cell'], []).append(item)
    for cell in cells.values():
        rng.shuffle(cell)
    out, names = [], sorted(cells)
    while any(cells.values()):
        for name in names:
            if cells[name]:
                out.append(cells[name].pop())
    return out


def spot_entries(chosen, checks, rows_by_path, a, round_no):
    sides = {side['question_key']: side for side in read_jsonl(os.path.join(a.golden, 'calc-operands.jsonl'))}
    sides.update({side['question_key']: side for part in ('draft', 'redraft')
                  for side in read_jsonl(os.path.join(a.golden, f'calc-raw-{part}.jsonl'))})
    entries = []
    passages = {}
    for item in chosen:
        key = question_key(item['question'])
        line = checks[key]
        view = {k: item[k] for k in ('question', 'language', 'category', 'answerable', 'expected_answer', 'gold_evidence',
                                     'evidence_language', 'tags', 'calc') if k in item}
        source = ''
        meta = line.get('meta') or {}
        if item.get('gold_evidence'):
            doc = item['gold_evidence'][0]['document']
            path = next((p for p in rows_by_path if os.path.basename(p) == doc), None)
            if path:
                source = context_around(os.path.join(a.root, path), item['gold_evidence'][0]['quote'])
        if line['type'] == 'cv' and key in sides:
            view['operands'] = sides[key]
        content = (f"Item type: {line['type']} ({TYPE_TAG[line['type']]}). Item:\n{json.dumps(view, ensure_ascii=False)}"
                   + (f"\n\nSource passage:\n<<<\n{source}\n>>>" if source else
                      "\n\nThe corpus holds US SEC 10-K filings, Italian listed companies' ESEF annual reports, ECB, "
                      "Federal Reserve, EBA and ESMA publications, Chinese Ministry of Finance accounting standards and "
                      "CSRC rules, for fiscal years about 2022 to 2025."))
        params = {'model': SPOT_MODEL, 'max_tokens': SPOT_MAX_TOKENS, 'system': SYSTEM_SPOT,
                  'messages': [{'role': 'user', 'content': content}],
                  'output_config': {'format': {'type': 'json_schema', 'schema': VERDICT_SCHEMA}}}
        entries.append((f'q{round_no}_{key}', params, {'question_key': key, 'type': line['type'], 'round': round_no}))
    return entries


def context_around(path, quote, width=6000):
    with open(path, encoding='utf-8', errors='replace') as handle:
        text = handle.read()
    at = text.find(quote)
    if at < 0:
        return ''
    side = width // 2
    while True:
        chunk = text[max(0, at - side):at + len(quote) + side]
        if ntok(chunk) <= PASSAGE_CUT or side < 100:
            return chunk
        side = side * 3 // 4


def run_spot(a, entries, part):
    prices = load_prices(a.prices)
    hold = reserve([params for _, params, _ in entries], SPOT_MODEL, prices) + spent(os.path.join(a.golden, 'usage.jsonl'), prices)
    say(f'{part} requests: {len(entries)}; reservation with spend so far: ${hold:.2f}')
    if a.dry_run:
        return
    preflight_ok(a.preflight)
    if hold > CAP_USD:
        raise SystemExit(f'refused: {part} would take the reservation above the cap')
    client = client_or_wait()
    submit_and_collect(a.golden, part, SPOT_MODEL, entries, client, poll=not a.no_wait)
    spot_lines(a.golden, part)


def spot_lines(G, part):
    requests = read_jsonl(os.path.join(G, f'requests-{part}.jsonl'))
    replies = {row['custom_id']: row['reply'] for row in read_jsonl(os.path.join(G, f'replies-{part}.jsonl'))}
    lines = []
    for row in requests:
        reply = replies.get(row['custom_id'])
        verdict = reply.get('verdict') if isinstance(reply, dict) and reply.get('verdict') in ('ok', 'error') else 'error'
        lines.append({'question_key': row['meta']['question_key'], 'type': row['meta']['type'],
                      'round': row['meta']['round'], 'verdict': verdict})
    write_jsonl(os.path.join(G, 'spotcheck.jsonl'), lines, mode='a')
    say(f'{part}: {len(lines)} spot-check lines')


def cmd_redraft(a):
    """Redraft once the types named: missing items of short cells, or a whole type above 10% spot-check errors."""
    manifest, rows_by_path = common_inputs(a)
    types = [t for t in a.types.split(',') if t]
    checks = read_jsonl(os.path.join(a.golden, 'checks.jsonl'))
    spot = read_jsonl(os.path.join(a.golden, 'spotcheck.jsonl'))
    err = {}
    for line in spot:
        if line['round'] == 1:
            err.setdefault(line['type'], []).append(line['verdict'])
    whole = {t for t in types if t in err and err[t].count('error') / len(err[t]) > 0.10}
    kept = {}
    for line in checks:
        kept[(line['type'], line['cell'], line['half'])] = kept.get((line['type'], line['cell'], line['half']), 0) + 1
    index = corpus_index(manifest, a.root)
    used = set()
    for row in read_jsonl(os.path.join(a.golden, 'requests-draft.jsonl')):
        meta = row['meta']
        if meta.get('pid') and meta['type'] not in whole:
            lang = meta['evidence_language'] or rows_by_path[meta['md_path']]['language']
            used.add((meta['half'], lang, meta['pid']))
    wanted = {}
    for kind in types:
        for q, e in cells_of(kind):
            for half in ('dev', 'test'):
                cell = cell_code(q, e)
                reg = REGISTERED[kind] if not kind.startswith('n') else 7
                if kind in whole:
                    wanted[(kind, cell, half)] = DRAFT_N[kind] if not kind.startswith('n') else DRAFT_N[kind] // 3
                else:
                    missing = reg - kept.get((kind, cell, half), 0)
                    if missing > 0:
                        wanted[(kind, cell, half)] = -(-missing * 6 // 5)
    slots, _ = plan_slots(index, manifest, wanted=wanted, used=used)
    by_type = {}
    for slot in slots:
        by_type.setdefault(slot['type'], []).append(slot)
    prices = load_prices(a.prices)
    so_far = spent(os.path.join(a.golden, 'usage.jsonl'), prices)
    take, held = [], so_far
    start = 1 + len(read_jsonl(os.path.join(a.golden, 'requests-draft.jsonl')))
    for kind in sorted(by_type, key=lambda k: len(by_type[k])):
        entries = draft_entries(by_type[kind], rows_by_path, serial_start=start + len(take))
        cost = reserve([p for _, p, _ in entries], DRAFT_MODEL, prices)
        spot_cost = Decimal(10) * (Decimal(2 * REQUEST_CUT) * prices[(SPOT_MODEL, 'batch_input_tokens')]
                                   + Decimal(SPOT_MAX_TOKENS) * prices[(SPOT_MODEL, 'batch_output_tokens')])
        if held + cost + spot_cost <= CAP_USD:
            take += entries
            held += cost + spot_cost
        else:
            say(f'type {kind}: left out by the reservation; keeps its first draft')
    say(f'redraft requests: {len(take)}; reservation with spend so far: ${held:.2f}')
    if a.dry_run or not take:
        return
    preflight_ok(a.preflight)
    client = client_or_wait()
    submit_and_collect(a.golden, 'redraft', DRAFT_MODEL, take, client, poll=not a.no_wait)
    materialize(a.golden, 'redraft', rows_by_path)


def cmd_providers(a):
    preflight_ok(a.preflight)
    models = a.models.split(',') if a.models else [DRAFT_MODEL, SPOT_MODEL]
    step2 = models == [MR_MODEL]
    head = os.popen('git -C ' + json.dumps(a.repo) + ' rev-parse HEAD').read().strip()
    with open(os.path.join(a.golden, 'run-head-OS-06-2.txt' if step2 else 'run-head.txt'), 'w') as handle:
        handle.write(head + '\n')
    client = client_or_wait()
    out, usage = [], []
    for model in models:
        try:
            message = client.messages.create(model=model, max_tokens=PROVIDER_MAX_TOKENS, system='Reply with one word.',
                                             messages=[{'role': 'user', 'content': 'Say: ready'}])
            out.append({'model': model, 'answered': True, 'http_status': 200})
            usage += usage_lines(model, message.usage, batch=False, step='OS-06-2' if step2 else 'OS-06-1')
        except Exception as error:  # noqa: BLE001
            out.append({'model': model, 'answered': False, 'http_status': http_status(error)})
            say(f'{model}: {type(error).__name__}')
    write_jsonl(os.path.join(a.golden, 'usage-machine-read.jsonl' if step2 else 'usage.jsonl'), usage, mode='a')
    prior = json.load(open(os.path.join(a.golden, 'providers.json'))) if os.path.exists(os.path.join(a.golden, 'providers.json')) else []
    with open(os.path.join(a.golden, 'providers.json'), 'w') as handle:
        json.dump(prior + out if step2 else out, handle, indent=1)
    bad = [one for one in out if not one['answered']]
    if bad:
        print(f"waiting for the owner: {'OS-06-2' if step2 else 'OS-06-1'} (Anthropic route: host not reached, HTTP {bad[0]['http_status']})")
        raise SystemExit(3)
    say('providers answered')


def cmd_pack(a):
    """Review packs (task 2): decision 6 languages for the reviewer; decision 7 (a) adds a second pack."""
    items = read_jsonl(os.path.join(a.golden, 'draft-checked.jsonl'))
    checks = {line['question_key']: line for line in read_jsonl(os.path.join(a.golden, 'checks.jsonl'))}
    sides = {side['question_key']: side for side in read_jsonl(os.path.join(a.golden, 'calc-operands.jsonl'))}
    whys = {n['question_key']: n['why'] for n in read_jsonl(os.path.join(a.golden, 'refusal-notes.jsonl'))}
    reviewer_langs = set(a.reviewer_langs.split(','))
    second = a.decision7 == 'a'

    def reader_of(item):
        both = {item['language'], item.get('evidence_language') or item['language']}
        if both <= reviewer_langs:
            return 'reviewer'
        return 'second' if second else None

    readable = [item for item in items if reader_of(item)]
    rng = random.Random(SEED)
    must = [i for i in readable if checks[question_key(i['question'])]['type'] in ('cv', 'n2', 'n3')]
    chosen, keys = list(must), {question_key(i['question']) for i in must}

    def add(pool, n):
        pool = [i for i in pool if question_key(i['question']) not in keys]
        rng.shuffle(pool)
        for item in pool[:n]:
            chosen.append(item)
            keys.add(question_key(item['question']))

    for kind in ('xf', 'xt'):
        cells = {}
        for item in readable:
            line = checks[question_key(item['question'])]
            if line['type'] == kind:
                cells.setdefault(line['cell'], []).append(item)
        for cell in sorted(cells):
            add(cells[cell], 12 - sum(1 for i in chosen if checks[question_key(i['question'])]['cell'] == cell
                                       and checks[question_key(i['question'])]['type'] in ('xf', 'xt')))
    for kind in ('fl', 'tv'):
        for lang in LANGS:
            for half in ('dev', 'test'):
                add([i for i in readable if checks[question_key(i['question'])]['type'] == kind
                     and i['language'] == lang and i['split'] == half], 5)
    target = a.decision8 + -(-a.decision8 // 10)
    rest = spread([i for i in readable if question_key(i['question']) not in keys], checks, rng)
    chosen += rest[:max(0, target - len(chosen))]
    os.makedirs(os.path.join(a.golden, 'review'), exist_ok=True)
    head = ['# mark: approve when the question is clear and the expected answer is right and supported by the quote '
            '(for a refusal: the documents named cannot answer it for the stated reason); reject otherwise.',
            '# Fill only the `mark` column (approve or reject); `note` is optional. Do not edit other columns.']
    for reader in ('reviewer', 'second'):
        part = [i for i in chosen if reader_of(i) == reader]
        if not part:
            continue
        path = os.path.join(a.golden, 'review', f'pack-{reader}.csv')
        with open(os.path.join(a.golden, 'review', 'pack-README.txt'), 'w', encoding='utf-8') as handle:
            handle.write('\n'.join(line.lstrip('# ') for line in head) + '\n')
        with open(path, 'w', encoding='utf-8', newline='') as handle:
            writer = csv.writer(handle)
            writer.writerow(['review_key', 'reader', 'mark', 'note', 'type', 'question_language', 'evidence_language',
                             'question', 'expected_answer', 'evidence', 'calculation', 'refusal'])
            for item in part:
                key = question_key(item['question'])
                line = checks[key]
                evidence = '\n'.join(f"[{s['document']} | {s['section']}] {s['quote']}" for s in item.get('gold_evidence') or [])
                calc = ''
                if line['type'] == 'cv' and key in sides:
                    calc = (f"{sides[key]['operation']}("
                            + ', '.join(op['source_text'] for op in sides[key]['operands'])
                            + f") = {item['calc']['expected_value']}")
                refusal = (f"kind {line['type'][1]}: " + whys.get(key, '')) if line['type'].startswith('n') else ''
                writer.writerow([key, reader, '', '', line['type'], item['language'],
                                 item.get('evidence_language') or item['language'], item['question'],
                                 item.get('expected_answer') or '', evidence, calc, refusal])
        say(f'pack {reader}: {len(part)} rows')
    unread = len(items) - len(readable)
    say(f'readable items: {len(readable)}; items no reader can read: {unread}; pack target {target}')


MR_MODEL, MR_MAX_TOKENS, MR_SECOND_MAX_TOKENS, MR_CAP = 'claude-fable-5-2', 800, 2000, Decimal('35.00')
MR_PARTS = ('mr1', 'mr2')
MR_USAGE = 'usage-machine-read.jsonl'


def mr_entries(a, rows_by_path):
    """One request per item of the checked draft, in file order, by the spotcheck code path (round 2 shape)."""
    items = read_jsonl(os.path.join(a.golden, 'draft-checked.jsonl'))
    checks = {line['question_key']: line for line in read_jsonl(os.path.join(a.golden, 'checks.jsonl'))}
    entries = []
    for cid, params, meta in spot_entries(items, checks, rows_by_path, a, round_no=2):
        params = dict(params, model=MR_MODEL, max_tokens=MR_MAX_TOKENS,
                      output_config=dict(params['output_config'], effort='medium'))
        meta = {'question_key': meta['question_key'], 'type': meta['type']}
        entries.append((meta['question_key'], params, meta))
    return entries


def cmd_machine_read(a):
    _, rows_by_path = common_inputs(a)
    prices = load_prices(a.prices)
    usage_path = os.path.join(a.golden, MR_USAGE)
    if a.second_pass:
        return mr_second_pass(a, rows_by_path, prices, usage_path)
    entries = mr_entries(a, rows_by_path)
    hold = reserve([p for _, p, _ in entries], MR_MODEL, prices)
    twice = sum(2 * request_tokens(p) for _, p, _ in entries)
    spot = [line['quantity'] for line in read_jsonl(os.path.join(a.golden, 'usage.jsonl'))
            if line['model'] == SPOT_MODEL and line['unit'] == 'batch_output_tokens']
    if a.prepare:
        write_jsonl(os.path.join(a.golden, 'requests-mr1.jsonl'),
                    [{'custom_id': c, 'params': p, 'meta': m} for c, p, m in entries])
        print(f'machine-read requests: {len(entries)}')
        print(f'estimate batch_input_tokens (twice the local count): {twice}')
        print(f'reservation of the first batch: ${hold:.2f}')
        print(f'spot-check reads: largest batch_output_tokens {max(spot) if spot else 0}; above {MR_MAX_TOKENS}: {sum(1 for x in spot if x > MR_MAX_TOKENS)} of {len(spot)}')
        return
    preflight_ok(a.preflight)
    if hold + spent(usage_path, prices) > MR_CAP:
        print('waiting for the owner: OS-06-2 (estimate above the cap golden-machine-review)')
        raise SystemExit(3)
    client = client_or_wait()
    submit_and_collect(a.golden, 'mr1', MR_MODEL, entries, client, poll=not a.no_wait, usage_file=MR_USAGE,
                       label='machine read')
    mr_states(a.golden)


def mr_states(G):
    """Verdict state per question key from the replies and pending files of both passes; writes machine-read.jsonl
    when no request is pending."""
    items = read_jsonl(os.path.join(G, 'draft-checked.jsonl'))
    checks = {line['question_key']: line for line in read_jsonl(os.path.join(G, 'checks.jsonl'))}
    state = {}
    for part in MR_PARTS:
        for row in read_jsonl(os.path.join(G, f'replies-{part}.jsonl')):
            reply = row['reply']
            verdict = reply.get('verdict') if isinstance(reply, dict) else None
            state[row['custom_id']] = ((verdict, 'read') if verdict in ('ok', 'error') else ('none', 'format'))
        for row in read_jsonl(os.path.join(G, f'pending-{part}.jsonl')):
            kind = row['reason']
            final = part == 'mr2' or kind in ('refusal', 'format')
            state[row['custom_id']] = ('none', kind) if final else ('pending', kind)
        if part == 'mr2':
            for row in read_jsonl(os.path.join(G, 'not-sent-mr2.jsonl')):
                state[row['custom_id']] = ('none', 'not sent (cap)')
    pending = [k for k, v in state.items() if v[0] == 'pending']
    replies = []
    for part in MR_PARTS:
        replies += read_jsonl(os.path.join(G, f'replies-{part}.jsonl'))
    write_jsonl(os.path.join(G, 'machine-read-replies.jsonl'), replies)
    say(f'machine read: {sum(1 for v in state.values() if v[0] == "ok")} ok, '
        f'{sum(1 for v in state.values() if v[0] == "error")} error, {sum(1 for v in state.values() if v[0] == "none")} none, '
        f'{len(pending)} pending, {len(items) - len(state)} without a result')
    if pending or len(state) < len(items):
        return pending
    lines = []
    for item in items:
        key = question_key(item['question'])
        verdict, basis = state[key]
        lines.append({'question_key': key, 'type': checks[key]['type'], 'verdict': verdict, 'basis': basis})
    write_jsonl(os.path.join(G, 'machine-read.jsonl'), lines)
    say('machine-read.jsonl written')
    return []


def mr_second_pass(a, rows_by_path, prices, usage_path):
    pending = mr_states(a.golden)
    if not pending:
        say('no pending request: no second pass')
        return
    first = {row['custom_id']: row for row in read_jsonl(os.path.join(a.golden, 'requests-mr1.jsonl'))}
    cand = []
    for key in pending:
        params = dict(first[key]['params'], max_tokens=MR_SECOND_MAX_TOKENS)
        cost = reserve([params], MR_MODEL, prices)
        cand.append((cost, key, params, first[key]['meta']))
    cand.sort(key=lambda one: (one[0], one[1]))
    held, take, left = spent(usage_path, prices), [], []
    for cost, key, params, meta in cand:
        if held + cost <= MR_CAP:
            take.append((key, params, meta))
            held += cost
        else:
            left.append({'custom_id': key})
    say(f'second pass: {len(take)} requests, {len(left)} not sent (cap); reservation with spend so far: ${held:.2f}')
    if a.dry_run:
        return
    preflight_ok(a.preflight)
    write_jsonl(os.path.join(a.golden, 'not-sent-mr2.jsonl'), left)
    if take:
        client = client_or_wait()
        submit_and_collect(a.golden, 'mr2', MR_MODEL, take, client, poll=not a.no_wait, usage_file=MR_USAGE,
                           label='second pass')
    mr_states(a.golden)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest='cmd', required=True)

    def common(sp, paid=False):
        sp.add_argument('--manifest', required=True)
        sp.add_argument('--root', required=True)
        sp.add_argument('--golden', required=True)
        if paid:
            sp.add_argument('--prices', required=True)
            sp.add_argument('--preflight', required=True)
            sp.add_argument('--dry-run', action='store_true')
            sp.add_argument('--no-wait', action='store_true')

    sp = sub.add_parser('sources'); common(sp); sp.add_argument('--out', required=True)
    sp.set_defaults(fn=cmd_sources)
    sp = sub.add_parser('providers'); sp.add_argument('--golden', required=True); sp.add_argument('--preflight', required=True)
    sp.add_argument('--models', default='')
    sp.add_argument('--repo', required=True); sp.set_defaults(fn=cmd_providers)
    sp = sub.add_parser('draft'); common(sp, paid=True); sp.set_defaults(fn=cmd_draft)
    sp = sub.add_parser('checks'); common(sp); sp.add_argument('--packs', required=True)
    sp.add_argument('--sidecar-src'); sp.add_argument('--replace-types', default='')
    sp.set_defaults(fn=cmd_checks)
    sp = sub.add_parser('spotcheck'); common(sp, paid=True); sp.add_argument('--round', type=int, default=1, choices=[1, 2])
    sp.add_argument('--types', default=''); sp.set_defaults(fn=cmd_spotcheck)
    sp = sub.add_parser('redraft'); common(sp, paid=True); sp.add_argument('--types', required=True); sp.set_defaults(fn=cmd_redraft)
    sp = sub.add_parser('collect'); common(sp); sp.add_argument('--part', required=True); sp.add_argument('--no-wait', action='store_true')
    sp.set_defaults(fn=cmd_collect)
    sp = sub.add_parser('machine-read'); common(sp, paid=True); sp.add_argument('--prepare', action='store_true')
    sp.add_argument('--second-pass', action='store_true'); sp.set_defaults(fn=cmd_machine_read)
    sp = sub.add_parser('pack'); sp.add_argument('--golden', required=True); sp.add_argument('--reviewer-langs', required=True)
    sp.add_argument('--decision7', required=True, choices=['a', 'b', 'none']); sp.add_argument('--decision8', type=int, required=True)
    sp.set_defaults(fn=cmd_pack)
    a = p.parse_args()
    a.fn(a)


if __name__ == '__main__':
    main()
