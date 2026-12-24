"""Quick 261223-fzh driver: finance human golden v1 (owner-written Chinese questions). No step calls a model or a network.

  topics        the private topic map and the source list (T1)
  page-write    the page "写问题" (T2); refused when a passage sentence would stand in it
  intake        checks on the owner's questions (H4-3, H4-4, H4-6) (T4)
  site-requests the request file of the site leg (D3); it sends nothing: the live run waits for `start fzh site candidates`
  site-convert  the finished site run's `traces.jsonl` as the input of `pool --site`; no database is read
  pool          local lexical leg, optional site candidates, seeded order (T4)
  page-confirm  the page "确认证据" (T5)
  freeze        items, H4 checks, ids and salts, H2 lines, private files and the counts-only record (T7)

Registered in `261223-fzh-GATES.md`. Run in the eval environment of a current checkout; every path is an argument, every
output with corpus or question text must lie under a `private` directory. Output lines carry counts, codes and hashes.

  uv run --with tiktoken --directory <checkout>/eval python <abs>/human_golden.py <command> ...

Owner decisions: D1 `topics --english yes|no`; D3 `pool --site FILE`; D2 mode B and a translation for D4 need an amendment
of the gates file, so no switch offers them.
"""
import argparse
import collections
import csv
import hashlib
import json
import math
import os
import random
import re
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import golden_draft  # noqa: E402
import human_golden_pages as pages  # noqa: E402
import keys as corpus_keys  # noqa: E402

SEED = 42
HALVES = ('dev', 'test')
# Amendment 1 (A1-1) of the gates file.
WRITTEN = {('zh', 'dev'): 68, ('zh', 'test'): 14, ('en', 'dev'): 30, ('en', 'test'): 6,
           ('k1', 'dev'): 8, ('k1', 'test'): 3, ('k2', 'dev'): 8, ('k2', 'test'): 3}
PER_PASSAGE = 2
LEG_TOP, POOL_MAX, IT_TOP = 10, 12, 5
MAX_SENTENCES = 3
HEADING_MAX = 80
HEADINGS_PER_DOC = 60
KIND_LABEL = {'annual_report': '年报', 'authority_report': '监管机构报告', 'legislation': '法规',
              'standard_material': '会计准则材料', 'guideline': '监管指引'}
LIMIT_LINE = ('A no-answer label means "the owner found no answer among the pooled candidates and by search in the Chinese '
              'and English text"; it is not a proof over the whole corpus.')
ENGLISH_LIMIT = ('Known limits (Amendment 1): no-answer labels are weaker for English text, because no table and not every English paragraph '
                 'could be searched; the local leg rarely finds English passages; 18 of the 33 Chinese files on the cards showed no heading.')


def say(*parts):
    print('[human-golden]', *parts, flush=True)


def refuse(reason):
    sys.exit(f'refused: {reason}')


def sha_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha_json(value):
    return sha_bytes(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode('utf-8'))


def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def write_private(path, text):
    from rag_eval.golden_io import write_private_atomic
    path = Path(path).absolute()
    if 'private' not in path.parts:
        refuse(f'{path.name} holds private text and its path has no `private` directory')
    write_private_atomic(path, text.encode('utf-8'))


def dump(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, indent=1) + '\n'


def dump_lines(values):
    return ''.join(json.dumps(one, ensure_ascii=False, sort_keys=True) + '\n' for one in values)


# ------------------------------------------------------------------ headings and titles

ZH_TOP = re.compile(r'^(第[一二三四五六七八九十百]+[章节编]\s*\S|[一二三四五六七八九十]+、\S)')
ZH_SUB = re.compile(r'^（[一二三四五六七八九十]+）\S')
ITEM = re.compile(r'^item\s*(\d{1,2}[a-c]?)\s*[.:]?\s*(.*)$', re.I)
ACT_UNIT = re.compile(r'^(?:Article \d+[a-z]*|(?:CHAPTER|TITLE|SECTION) [IVX\d]+)$')
NUMBERED = re.compile(r'^(?:\d+(?:\.\d+)*\.?\s+\S|Box \d)')
CAPTION = re.compile(r'^(?:figure|table|chart|table of contents)\b', re.I)
SENTENCE_END = '。；：，、;:.,?？!！'


def tidy(text):
    return re.sub(r'\s+', ' ', re.sub(r'[*_`|]+', ' ', text)).strip()


def headings_of(text, language, doc_kind):
    """Section headings only: heading marks and numbered heading lines. Captions, sentences and lines over 80 characters
    are left out, since a caption or a sentence can state what a passage says."""
    lines = [line.strip() for line in text.split('\n')]
    found = []
    if language == 'zh':
        lines = [re.sub(r'^#+\s*', '', line) for line in lines]
        found = [line for line in lines if ZH_TOP.match(line)]
        short = [line for line in found if len(line) <= 40 and line[-1] not in SENTENCE_END]
        found = short or [line for line in lines if ZH_SUB.match(line) and len(line) <= 40]
    elif doc_kind == 'annual_report':
        for line in lines:
            match = ITEM.match(tidy(line))
            if match:
                name = re.sub(r'\s+\d+(?:\s*[-–,]\s*\d+)*$', '', match.group(2)).strip()
                if name:
                    found.append(f'Item {match.group(1).upper()}. {name.rstrip(".")}')
    elif doc_kind == 'legislation':
        for index, line in enumerate(lines):
            if ACT_UNIT.match(line):
                name = next((one for one in lines[index + 1:index + 6] if one), '')
                if name and not name.startswith(('▼', '|', '1.', '(')) and not ACT_UNIT.match(name):
                    found.append(f'{line}: {tidy(name)}')
    else:
        marked = [tidy(golden_draft.HEADING.match(line).group(2)) for line in lines if golden_draft.HEADING.match(line)]
        numbered = [one for one in marked if NUMBERED.match(one)]
        found = numbered if len(numbered) >= 5 else marked
    out, seen = [], set()
    for one in found:
        one = tidy(one)
        key = ITEM.match(one).group(1).upper() if doc_kind == 'annual_report' and ITEM.match(one) else one.casefold()
        if key in seen or len(one) > HEADING_MAX or CAPTION.match(one) or one[-1:] in SENTENCE_END:
            continue
        seen.add(key)
        out.append(one)
    return out[:HEADINGS_PER_DOC]


def load_meta(root):
    out = {}
    for path in sorted(Path(root, 'meta').glob('*.json')):
        one = read_json(path)
        if one.get('md_path'):
            out[one['md_path']] = one
    return out


def doc_title(row, meta, titles):
    """The document's own name: the title of the publisher's listing, else issuer, reference and year."""
    listed = titles.get(row.get('source_url') or '')
    if listed:
        return re.split(r'\s*（\d{4}年', listed)[0].strip()
    name = meta.get('listed_name') or meta.get('issuer') or row['source_key']
    extra = [str(meta.get('reference') or '') if meta.get('reference') != name else '', str(row.get('fiscal_year') or '')]
    return ' '.join(one for one in [name, KIND_LABEL.get(row['doc_kind'], ''), *extra] if one)


# ------------------------------------------------------------------ topics

def share_out(groups, need):
    """Places per group, one at a time in the order of most passages first, at most two per passage; one for a group with
    a single passage. Raises when the half cannot hold the registered count."""
    room = {gid: (1 if n == 1 else PER_PASSAGE * n) for gid, n in groups.items()}
    quota = dict.fromkeys(groups, 0)
    order = sorted(groups, key=lambda gid: (-groups[gid], gid))
    while need:
        moved = False
        for gid in order:
            if need and quota[gid] < room[gid]:
                quota[gid] += 1
                need -= 1
                moved = True
        if not moved:
            raise ValueError('the groups cannot hold the registered count')
    return {gid: n for gid, n in quota.items() if n}


def build_topics(manifest, root, english):
    counts = dict(WRITTEN)
    if not english:
        for half in HALVES:
            counts[('zh', half)] += counts.pop(('en', half))
    meta, titles = load_meta(root), corpus_keys.load_titles(os.path.join(root, 'work'))
    index = collections.defaultdict(collections.Counter)
    for one in all_passages(manifest, root):
        index[(one['split'], one['language'])][one['group_id']] += 1
    docs = collections.defaultdict(list)
    for row in manifest:
        text = Path(root, row['md_path']).read_text(encoding='utf-8', errors='replace')
        docs[(row['group_id'], row['language'])].append({
            'md_path': row['md_path'], 'title': doc_title(row, meta.get(row['md_path'], {}), titles), 'lang': row['language'],
            'year': row['fiscal_year'], 'headings': headings_of(text, row['language'], row['doc_kind'])})
    rng, cards = random.Random(SEED), []
    for half in HALVES:
        for section in ('zh', 'en', 'k1', 'k2'):
            if (section, half) not in counts:
                continue
            block = f'{section}-{HALVES.index(half) + 1}'
            if section in ('k1', 'k2'):
                cards.append({'block': block, 'half': half, 'section': section, 'group_id': None,
                              'quota': counts[(section, half)], 'passages': 0, 'docs': []})
                continue
            groups = dict(index[(half, section)])
            quota = share_out(groups, counts[(section, half)])
            order = sorted(quota)
            rng.shuffle(order)
            for gid in order:
                cards.append({'block': block, 'half': half, 'section': section, 'group_id': gid, 'quota': quota[gid],
                              'passages': groups[gid], 'docs': sorted(docs[(gid, section)], key=lambda d: (d['title'], d['md_path']))})
    for number, card in enumerate(cards, 1):
        card['id'] = f'c{number:03d}'
    sources = collections.defaultdict(set)
    for row in manifest:
        one = meta.get(row['md_path'], {})
        listed = titles.get(row.get('source_url') or '')
        name = {'C-17': '中国证券监督管理委员会', 'C-18': '中国财政部会计司', 'C-12': 'Federal Reserve', 'C-09': 'European Central Bank',
                'C-14': 'European Banking Authority', 'C-15': 'European Securities and Markets Authority',
                'C-22': 'EU legislation'}.get(row['source_row'], '公司年报')
        title = doc_title(row, one, titles)
        sources[name].add(title if listed or row['language'] != 'it' else f'{title}（意大利语）')
    return {'schema_version': 1, 'english': english, 'seed': SEED, 'cards': cards,
            'sources': [{'name': name, 'items': sorted(items)} for name, items in sorted(sources.items())]}


def cmd_topics(args):
    manifest = golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))
    topics = build_topics(manifest, args.corpus, args.english == 'yes')
    write_private(args.out, dump(topics))
    for block in dict.fromkeys(card['block'] for card in topics['cards']):
        mine = [card for card in topics['cards'] if card['block'] == block]
        say(f"{block} ({mine[0]['half']}): {len(mine)} cards, {sum(c['quota'] for c in mine)} places, {sum(c['passages'] for c in mine)} passages, "
            f"{sum(len(d['headings']) for c in mine for d in c['docs'])} headings, {sum(not d['headings'] for c in mine for d in c['docs'])} files without a heading")
    say(f"places: {sum(card['quota'] for card in topics['cards'])}; sources: {sum(len(s['items']) for s in topics['sources'])}; topics sha256 {sha_json(topics)}")


# ------------------------------------------------------------------ the write page

BLOCK_TEXT = {
    'zh': ('中文文件', '卡片上是文件名和章节标题。用中文提问。'),
    'en': ('英文文件', '文件是英文的，请照样用中文提问。'),
    'k1': ('库里没有的问题：别的机构或文件', '问一个不在下面清单里的机构、法规或文件。要像真的金融问题。'),
    'k2': ('库里没有的问题：别的年份或市场', '问库里没有覆盖的年份或市场。要像真的金融问题。')}
BATCH = ('第一批', '第二批')


def write_page_data(topics):
    """The page's data: no half, group id, passage count or path."""
    blocks, cards = [], []
    for card in topics['cards']:
        title, hint = BLOCK_TEXT[card['section']]
        if card['block'] not in [one['id'] for one in blocks]:
            blocks.append({'id': card['block'], 'title': f"{BATCH[HALVES.index(card['half'])]}：{title}", 'hint': hint})
        name = '看清单写问题' if not card['docs'] else card['docs'][0]['title'] if len(card['docs']) == 1 else f"{card['docs'][0]['title']}，等 {len(card['docs'])} 个文件"
        docs = [{'title': '文件：' + d['title'] if len(card['docs']) > 1 else ('章节标题：' if d['headings'] else '这个文件没有章节标题，请看文件名写。'),
                 'lang': d['lang'], 'headings': d['headings']} for d in card['docs']]
        cards.append({'id': card['id'], 'block': card['block'], 'title': name, 'quota': card['quota'], 'docs': docs})
    return {'sha256': sha_json(topics), 'blocks': blocks, 'cards': cards, 'sources': topics['sources']}


def squash(text):
    return re.sub(r'\s+', '', text)


SENTENCE = re.compile(r'[^。！？.!?\n]+[。！？.!?]?')


def leaked_sentences(data, texts, names=()):
    """The strings of the page data that hold a whole corpus sentence (15 characters or more, ended by a stop mark); a
    company's own name that ends in a full stop is a title, not a sentence."""
    strings = {h for card in data['cards'] for d in card['docs'] for h in [d['title'], *d['headings']]}
    strings |= {one for group in data['sources'] for one in group['items']} | {card['title'] for card in data['cards']}
    sentences = {squash(one) for text in texts for one in SENTENCE.findall(text) if len(one) >= 15 and one[-1] in '。！？.!?'}
    sentences -= {squash(name) for name in names}
    out = []
    for one in sorted(strings):
        flat = squash(one)
        if any(flat[i:j] in sentences for i in range(len(flat)) for j in range(i + 15, len(flat) + 1)):
            out.append(one)
    return out


def cmd_page_write(args):
    topics = read_json(args.topics)
    data = write_page_data(topics)
    manifest = golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))
    leaked = leaked_sentences(data, [Path(args.corpus, row['md_path']).read_text(encoding='utf-8', errors='replace') for row in manifest],
                              [one[field] for one in load_meta(args.corpus).values() for field in ('issuer', 'listed_name') if one.get(field)])
    if leaked:
        refuse(f'{len(leaked)} strings of the page hold a corpus sentence')
    page = pages.write_page(data)
    write_private(args.out, page)
    longest = max((len(h) for c in data['cards'] for d in c['docs'] for h in d['headings']), default=0)
    say(f"write page: {len(page.encode('utf-8'))} bytes, sha256 {sha_bytes(page.encode('utf-8'))}, {len(data['cards'])} cards; corpus sentences in it: 0; longest heading {longest} characters")


# ------------------------------------------------------------------ intake

def load_bound(path, field, expected):
    data = read_json(path)
    if data.get('schema_version') != 1 or data.get(field) != expected:
        refuse(f'{Path(path).name} was not exported by this page ({field} differs)')
    return data


def cmd_intake(args):
    from rag_eval.near_dup import matches
    from rag_eval.review_queue import detect_language, mask_text
    topics = read_json(args.topics)
    cards = {card['id']: card for card in topics['cards']}
    export = load_bound(args.questions, 'topics_sha256', sha_json(topics))
    existing = [(one['id'], one['question']) for one in golden_draft.read_jsonl(args.golden_v1)]
    if not existing:
        refuse('the golden v1 file holds no item (check H4-4 needs it)')
    kept, dropped, returned = [], [], []
    for one in export['questions']:
        card, question = cards.get(one['card']), str(one['question']).strip()
        if card is None:
            refuse('a question names a card this page does not hold')
        row = {'key': golden_draft.question_key(question), 'question': question, 'card': card['id'], 'slot': one['slot'],
               'section': card['section'], 'half': card['half']}
        if mask_text(question) != question:
            (dropped if args.final else returned).append({**row, 'reason': 'pii'})
        elif detect_language(question) != 'zh':
            dropped.append({**row, 'reason': 'language'})
        elif matches(question, existing):
            dropped.append({**row, 'reason': 'duplicate'})
        else:
            existing.append((row['key'], question))
            kept.append(row)
    result = {'schema_version': 1, 'topics_sha256': export['topics_sha256'], 'export_sha256': sha_bytes(Path(args.questions).read_bytes()),
              'questions': kept, 'dropped': dropped, 'returned': returned}
    write_private(args.out, dump(result))
    say(f"questions: {len(export['questions'])}; kept {len(kept)}, dropped {dict(collections.Counter(d['reason'] for d in dropped))}, returned (pii) {len(returned)}")
    for (section, half), need in sorted(WRITTEN.items()):
        say(f"  {section} {half}: {sum(1 for r in kept if (r['section'], r['half']) == (section, half))} of {need}")
    if returned:
        say('the owner rewrites the returned questions once; then run again with --final')
        sys.exit(3)


# ------------------------------------------------------------------ pool

def grams(text):
    from rag_eval.matching import normalize_text
    folded = normalize_text(text)
    return [folded[i:i + 2] for i in range(len(folded) - 1)]


class Bm25:
    """Character 2-gram BM25 (k1 1.2, b 0.75), the local leg of H3."""

    def __init__(self, texts):
        self.postings, self.lengths = collections.defaultdict(list), []
        for number, text in enumerate(texts):
            found = collections.Counter(grams(text))
            self.lengths.append(sum(found.values()))
            for gram, count in found.items():
                self.postings[gram].append((number, count))
        self.mean = sum(self.lengths) / max(1, len(self.lengths)) or 1

    def top(self, query, limit):
        scores = collections.defaultdict(float)
        for gram in sorted(set(grams(query))):
            hits = self.postings.get(gram, ())
            idf = math.log(1 + (len(self.lengths) - len(hits) + 0.5) / (len(hits) + 0.5))
            for number, count in hits:
                scores[number] += idf * count * 2.2 / (count + 1.2 * (0.25 + 0.75 * self.lengths[number] / self.mean))
        return [number for number, _ in sorted(scores.items(), key=lambda one: (-one[1], one[0]))[:limit]]


ABBREVIATION = re.compile(r'(?:\b[A-Z]|\b(?:Inc|Corp|Co|Ltd|No|Nos|Art|Arts|Mr|Ms|Dr|vs|e\.g|i\.e|cf|approx|Fig|St|Jr))\.$')


def segments_of(text):
    """[slice, tappable] pairs whose slices join to `text` exactly; a tappable slice is one sentence without outer space."""
    cuts = [0]
    for match in re.finditer(r'[。！？；]+[”’」』）]*|[.!?]+["”’)]*(?=\s)|\n+', text):
        if match.group(0)[0] == '.' and ABBREVIATION.search(text[max(0, match.start() - 12):match.start() + 1]):
            continue
        cuts.append(match.end())
    cuts.append(len(text))
    out = []
    for start, end in zip(cuts, cuts[1:]):
        piece = text[start:end]
        body = piece.strip()
        if not body:
            if piece:
                out.append([piece, 0])
            continue
        lead = piece[:len(piece) - len(piece.lstrip())]
        tail = piece[len(piece.rstrip()):]
        if lead:
            out.append([lead, 0])
        out.append([body, 1 if sum(ch.isalnum() for ch in body) >= 2 else 0])
        if tail:
            out.append([tail, 0])
    return out


def all_passages(manifest, root):
    """Every text passage of the corpus as plan 11-06 cut them. The cut counts tokens and is slow, so it is kept beside the
    corpus under the hash of the manifest, after every file was checked against the manifest's own hash."""
    path = Path(root, f'passages-{sha_json(manifest)[:16]}.json')
    if path.exists():
        return read_json(path)
    for row in manifest:
        if sha_bytes(Path(root, row['md_path']).read_bytes()) != row['sha256_md']:
            refuse('a corpus file differs from the hash of the manifest')
    found = [one for row in manifest for one in golden_draft.passages_of(row, root) if one['kind'] == 'text']
    write_private(path, json.dumps(found, ensure_ascii=False))
    return found


def cmd_site_requests(args):
    """Retrieval-only requests for the site leg as a golden file; the labels in it are placeholders no reading uses."""
    from rag_sidecar.contracts.golden import GoldenItem
    items = [GoldenItem(id=f"fzh-req-{one['key']}", question=one['question'], language='zh', category='no_answer', answerable=False,
                        review_status='approved', provenance='human', split='dev', tags=['request_only']).model_dump(mode='json')
             for one in read_json(args.intake)['questions']]
    write_private(args.out, dump_lines(items))
    say(f'site requests written: {len(items)}. Nothing was sent. The run needs the estimate shown to the owner and the word `start fzh site candidates`')


def cmd_site_convert(args):
    """The first ten candidates of each question as the site ranked them, before any refusal. A question without its trace
    or with a failed stage stops the conversion, so a failed search is never read as "nothing found"."""
    from rag_sidecar.contracts.eval_run import RagTrace
    questions = {one['key']: one['question'] for one in read_json(args.intake)['questions']}
    manifest = golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))
    names = {}
    for row in manifest:
        name = os.path.basename(row['md_path'])
        names[name.casefold()] = names[os.path.splitext(name)[0].casefold()] = name
    traces = {}
    for line in golden_draft.read_jsonl(args.traces):
        trace = RagTrace.model_validate(line)
        key = (trace.item_id or '').removeprefix('fzh-req-')
        if key not in questions or key in traces or trace.query != questions[key]:
            refuse('a trace belongs to no question of this intake, or a question has two')
        traces[key] = trace
    missing = len(questions) - len(traces)
    failed = sum(bool({'error', 'timeout', 'aborted'} & set(trace.stage_status.values())) for trace in traces.values())
    if missing or failed:
        refuse(f'{missing} questions have no trace and {failed} have a failed stage; run those again')
    out, unknown = [], 0
    for key in sorted(traces):
        for hit in sorted(traces[key].candidates, key=lambda one: one.rank)[:LEG_TOP]:
            document = names.get(os.path.basename(hit.document_name or '').casefold())
            unknown += document is None
            out.append({'key': key, 'rank': hit.rank, 'document': document, 'heading': '', 'text': hit.content})
    if unknown:
        refuse(f'{unknown} candidates name a document the manifest does not hold')
    write_private(args.out, dump_lines(out))
    empty = sum(not trace.candidates for trace in traces.values())
    degraded = sum('degraded' in trace.stage_status.values() for trace in traces.values())
    say(f'site candidates: {len(out)} for {len(traces)} questions; without a candidate {empty}, with a degraded stage {degraded}')


def cmd_pool(args):
    intake = read_json(args.intake)
    if intake['returned']:
        refuse('intake still holds returned questions')
    manifest = golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))
    by_name = {os.path.basename(row['md_path']): row for row in manifest}
    passages = {one['pid']: one for one in all_passages(manifest, args.corpus)}
    ordered = list(passages.values())
    local = Bm25([one['text'] for one in ordered])
    site = collections.defaultdict(list)
    for one in golden_draft.read_jsonl(args.site) if args.site else []:
        site[one['key']].append(one)
    known = {one['key'] for one in intake['questions']}
    if args.site and set(site) - known:
        refuse('the site file names a question the intake does not hold')
    lines = []
    for one in intake['questions']:
        legs = {'local': [ordered[number] for number in local.top(one['question'], LEG_TOP)], 'site': []}
        for hit in sorted(site[one['key']], key=lambda hit: hit['rank'])[:LEG_TOP]:
            row = by_name.get(os.path.basename(hit['document']))
            if row is None:
                refuse('a site candidate names a document the manifest does not hold')
            pid = hashlib.sha256((row['md_path'] + '\0' + hit['text']).encode('utf-8')).hexdigest()[:16]
            legs['site'].append({'pid': pid, 'md_path': row['md_path'], 'group_id': row['group_id'], 'split': row['split'],
                                 'language': row['language'], 'heading': hit.get('heading') or '', 'text': hit['text'], 'kind': 'text'})
        shown = {}
        for rank in range(LEG_TOP):  # the legs take turns, so a cut at 12 leaves neither out
            for leg in ('site', 'local'):
                if rank < len(legs[leg]) and legs[leg][rank]['language'] != 'it':
                    shown.setdefault(squash(legs[leg][rank]['text']), legs[leg][rank])
        chosen = list(shown.values())[:POOL_MAX]
        random.Random(f"{SEED}:{one['key']}").shuffle(chosen)
        lines.append({**one, 'candidates': chosen,
                      'it_top5': sum(p['language'] == 'it' for leg in legs.values() for p in leg[:IT_TOP]),
                      'it_hidden': sum(p['language'] == 'it' for leg in legs.values() for p in leg),
                      'legs': {leg: [p['pid'] for p in found] for leg, found in legs.items()}})
    write_private(args.out, dump_lines(lines))
    say(f"pool: {len(lines)} questions, passages searched {len(ordered)}; candidates shown {sum(len(p['candidates']) for p in lines)}; site leg {'read' if args.site else 'not run'}")
    for section in ('zh', 'en', 'k1', 'k2'):
        mine = [p for p in lines if p['section'] == section]
        say(f"  {section}: {len(mine)} questions, {sum(not p['candidates'] for p in mine)} without a candidate, "
            f"{sum(not any(c['language'] == 'en' for c in p['candidates']) for p in mine)} without an English one, {sum(p['it_top5'] > 0 for p in mine)} with an Italian passage in a top 5")


# ------------------------------------------------------------------ the confirm page

def page_passages(pool, manifest, root):
    """{pid: passage} of every zh and en passage and every candidate; a sentence can be tapped only when it stands
    verbatim in its file (H4-1)."""
    passages = {one['pid']: one for one in all_passages(manifest, root) if one['language'] in ('zh', 'en')}
    passages.update({c['pid']: c for line in pool for c in line['candidates'] if c['pid'] not in passages})
    files, out = {}, {}
    for pid in sorted(passages):
        one = passages[pid]
        if one['md_path'] not in files:
            files[one['md_path']] = Path(root, one['md_path']).read_text(encoding='utf-8', errors='replace')
        parts = [[text, 1 if tap and text in files[one['md_path']] else 0] for text, tap in segments_of(one['text'])]
        out[pid] = {**one, 'segments': parts}
    return out


def pool_order(pool):
    """The DEV half first, so stopping early costs TEST places first; inside a half a seeded order mixes the kinds."""
    out = []
    for half in HALVES:
        mine = sorted((one for one in pool if one['half'] == half), key=lambda one: one['key'])
        random.Random(f'{SEED}:{half}').shuffle(mine)
        out += mine
    return out


def cmd_page_confirm(args):
    pool = golden_draft.read_jsonl(args.pool)
    if not pool:
        refuse('the pool holds no question')
    manifest = golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))
    meta, titles = load_meta(args.corpus), corpus_keys.load_titles(os.path.join(args.corpus, 'work'))
    names = {row['md_path']: doc_title(row, meta.get(row['md_path'], {}), titles) for row in manifest}
    passages = page_passages(pool, manifest, args.corpus)
    data = {'sha256': sha_json(pool), 'items': [{'key': one['key'], 'q': one['question'], 'c': [c['pid'] for c in one['candidates']]} for one in pool_order(pool)],
            'passages': {pid: {'d': names[one['md_path']], 'h': one['heading'], 'l': one['language'], 's': one['segments']} for pid, one in passages.items()}}
    page = pages.confirm_page(data)
    write_private(args.out, page)
    say(f"confirm page: {len(page.encode('utf-8'))} bytes, sha256 {sha_bytes(page.encode('utf-8'))}, {len(pool)} questions, {len(passages)} passages")


# ------------------------------------------------------------------ freeze

def item_id(kind, cell, serial, half, prefix='fh1'):
    from rag_eval.split import assign_split
    salt = 0
    while assign_split(f'{prefix}-{kind}-{cell}-h-{serial:04d}-{salt:x}') != half:
        salt += 1
    return f'{prefix}-{kind}-{cell}-h-{serial:04d}-{salt:x}'


def judge(line, decision, passages, files, rows):
    """(item fields, None) or (None, reason) for one confirmed question."""
    from rag_eval.review_queue import mask_text
    if decision is None:
        return None, 'undecided'
    if decision['choice'] == 'skip':
        return None, 'skipped'
    base = {'question': line['question'], 'language': 'zh', 'review_status': 'approved', 'provenance': 'human',
            'tags': [f"written_{line['section']}"]}
    if decision['choice'] == 'no_answer':
        built = line['section'] in ('k1', 'k2')
        if line['it_top5'] and not built:
            return None, 'it_unread'
        tags = base['tags'] + ['by_construction' if built else 'found'] + (['it_unread'] if line['it_top5'] else [])
        return {**base, 'type': 'hn', 'cell': 'zh', 'split': line['half'], 'category': 'no_answer', 'answerable': False, 'tags': tags}, None
    if decision['choice'] != 'evidence':
        return None, 'contract'
    marks, answer = decision.get('evidence') or [], str(decision.get('answer') or '').strip()
    if not 1 <= len(marks) <= MAX_SENTENCES or not answer:
        return None, 'contract'
    spans, halves, languages = [], set(), set()
    for mark in marks:
        one = passages.get(mark['pid'])
        parts = one['segments'] if one else []
        if not 0 <= mark['segment'] < len(parts) or not parts[mark['segment']][1]:
            return None, 'quote'
        quote = parts[mark['segment']][0]
        if quote not in files(one['md_path']):
            return None, 'quote'
        span = {'document': os.path.basename(one['md_path']), 'section': one['heading'], 'quote': quote}
        if span not in spans:
            spans.append(span)
        halves.add(rows[one['md_path']]['split'])
        languages.add(one['language'])
    if 'train' in halves:
        return None, 'train_evidence'
    if len(halves) != 1:
        return None, 'mixed_half'
    if len(languages) != 1:
        return None, 'contract'
    if mask_text(answer) != answer:
        return None, 'pii'
    language = languages.pop()
    cross = language != 'zh'
    return {**base, 'type': 'hx' if cross else 'hq', 'cell': f'zh{language}', 'split': halves.pop(), 'answerable': True,
            'category': 'cross_lingual' if cross else 'general', 'evidence_language': language, 'expected_answer': answer,
            'gold_evidence': spans}, None


def h2_lines(items):
    count = collections.Counter((one.split, one.answerable) for one in items)
    dev_yes, dev_no, test_yes, test_no = (count[key] for key in (('dev', True), ('dev', False), ('test', True), ('test', False)))
    minimums = dev_yes >= 20 and dev_no >= 10 and test_yes >= 6 and test_no >= 3
    said = f'DEV {dev_yes} answerable, {dev_no} no answer; TEST {test_yes} answerable, {test_no} no answer'
    cross = sum(1 for one in items if one.split == 'dev' and one.category == 'cross_lingual' and one.evidence_language == 'en')
    if minimums and dev_yes + dev_no >= 100:
        first = 'H2 real-ready: PASS'
    elif minimums and len(items) >= 100:
        first = 'H2 floor-ready: PASS'
    else:
        first = f'H2: FAIL ({said})'
    return [first, f"H2 cell zh->en: {'read' if cross >= 20 else 'not read (below 20)'}"], said


def cmd_freeze(args):
    from pydantic import ValidationError
    from rag_eval.golden_io import golden_sha256
    from rag_eval.near_dup import matches
    from rag_eval.split import write_manifest
    from rag_sidecar.contracts.golden import GoldenItem
    pool = golden_draft.read_jsonl(args.pool)
    decisions = {one['key']: one for one in load_bound(args.decisions, 'pool_sha256', sha_json(pool))['decisions']}
    asked = {str(one['question']).strip() for one in read_json(args.questions)['questions']}
    manifest = golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))
    rows = {row['md_path']: row for row in manifest}
    passages, texts = page_passages(pool, manifest, args.corpus), {}

    def files(md_path):
        if md_path not in texts:
            texts[md_path] = Path(args.corpus, md_path).read_text(encoding='utf-8', errors='replace')
        return texts[md_path]

    intake = read_json(args.intake)
    dropped = [{'key': one['key'], 'reason': one['reason']} for one in intake['dropped']]
    kept, existing = [], []
    for line in pool_order(pool):
        if line['question'] not in asked:
            fields, reason = None, 'not_owner_text'
        elif matches(line['question'], existing):
            fields, reason = None, 'duplicate'
        else:
            fields, reason = judge(line, decisions.get(line['key']), passages, files, rows)
        if fields is None:
            dropped.append({'key': line['key'], 'reason': reason})
            continue
        existing.append((line['key'], line['question']))
        kept.append(fields)
    returned = [one for one in dropped if one['reason'] == 'pii' and one['key'] in decisions]
    if returned and not args.final:
        say('answers returned to the owner once (pii): ' + ', '.join(one['key'] for one in returned) + '; then run again with --final. Nothing was written')
        sys.exit(3)
    items = []
    for serial, fields in enumerate(sorted(kept, key=lambda one: (one['type'], one['cell'], one['split'])), 1):
        kind, cell = fields.pop('type'), fields.pop('cell')
        try:
            items.append(GoldenItem.model_validate({**fields, 'id': item_id(kind, cell, serial, fields['split'])}))
        except ValidationError:
            dropped.append({'key': golden_draft.question_key(fields['question']), 'reason': 'contract'})
    out = Path(args.out_dir)
    for name, part in (('golden', items), *((half, [one for one in items if one.split == half]) for half in HALVES)):
        write_private(out / f'{name}.jsonl', dump_lines([one.model_dump(mode='json') for one in part]))
    write_private(out / 'dropped.jsonl', dump_lines(dropped))
    write_manifest(out / 'split-manifest.json', {one.id: one.split for one in items})
    lines, said = h2_lines(items)
    per_passage = collections.Counter(span.quote for one in items for span in one.gold_evidence)
    record = [
        '# Finance human golden v1: record (quick 261223-fzh)', '',
        'Counts, hashes and code words only. Registered in `261223-fzh-GATES.md`.', '',
        *lines, f'counts: {said}; items {len(items)}',
        f'golden.jsonl sha256: {golden_sha256(out / "golden.jsonl")}',
        f'dev.jsonl sha256: {golden_sha256(out / "dev.jsonl")}', f'test.jsonl sha256: {golden_sha256(out / "test.jsonl")}',
        'manifest sha256: fill in from `python -m rag_eval.golden_set bump --set-id finance-human-v1`',
        f'questions export sha256: {sha_bytes(Path(args.questions).read_bytes())}', f'decisions export sha256: {sha_bytes(Path(args.decisions).read_bytes())}',
        f'pool sha256: {sha_json(pool)}', 'answer mode: A (no model)', f'site leg: {"read" if any(one["legs"]["site"] for one in pool) else "not run"}',
        f'owner minutes: {args.owner_minutes}', f'spend: ${args.spend}', f'quotes used by more than {PER_PASSAGE} items: {sum(n > PER_PASSAGE for n in per_passage.values())}', '',
        '| kind | cell | DEV | TEST |', '|---|---|---|---|']
    table = collections.Counter((*one.id.split('-')[1:3], one.split) for one in items)
    record += [f"| {kind} | {cell} | {table[(kind, cell, 'dev')]} | {table[(kind, cell, 'test')]} |" for kind, cell in sorted({key[:2] for key in table})]
    record += ['', '| drop reason | items |', '|---|---|', *(f'| {reason} | {n} |' for reason, n in sorted(collections.Counter(one['reason'] for one in dropped).items())), '', LIMIT_LINE, '', ENGLISH_LIMIT, '']
    Path(args.record).write_text('\n'.join(record), encoding='utf-8')
    for one in lines:
        say(one)
    say(f"{said}; dropped {dict(collections.Counter(one['reason'] for one in dropped))}")


def parser():
    p = argparse.ArgumentParser(description=__doc__.split('\n', 1)[0])
    sub = p.add_subparsers(dest='command', required=True)
    commands = {
        'topics': (cmd_topics, ['corpus', 'out']), 'page-write': (cmd_page_write, ['topics', 'corpus', 'out']),
        'intake': (cmd_intake, ['questions', 'topics', 'golden-v1', 'out']), 'site-requests': (cmd_site_requests, ['intake', 'out']),
        'site-convert': (cmd_site_convert, ['traces', 'intake', 'corpus', 'out']),
        'pool': (cmd_pool, ['intake', 'corpus', 'out']), 'page-confirm': (cmd_page_confirm, ['pool', 'corpus', 'out']),
        'freeze': (cmd_freeze, ['questions', 'intake', 'pool', 'decisions', 'corpus', 'out-dir', 'record', 'owner-minutes', 'spend'])}
    for name, (run, required) in commands.items():
        cmd = sub.add_parser(name)
        cmd.set_defaults(run=run)
        for flag in required:
            cmd.add_argument(f'--{flag}', required=True)
        if name == 'topics':
            cmd.add_argument('--english', choices=('yes', 'no'), required=True, help='decision D1')
        if name == 'pool':
            cmd.add_argument('--site', default=None, help='decision D3: the output of site-convert')
        if name in ('intake', 'freeze'):
            cmd.add_argument('--final', action='store_true', help='the owner has rewritten once; drop what still fails the PII check')
    return p


def main(argv=None):
    args = parser().parse_args(argv)
    args.run(args)


if __name__ == '__main__':
    main()
