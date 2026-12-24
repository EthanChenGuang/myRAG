"""Quick 261223-fzh, Amendment 2: `finance historical v1` from public question-and-answer pages of regulators.

  hosts       robots.txt and terms page of each host, stored for reading (needs --started "start fzh fetch")
  fetch       the question pages (needs the same word and the recorded reading of each host)
  extract     question and answer pairs, by rules only
  candidates  filters, leakage rule, duplicates and the local evidence leg
  sample      20 answerable candidates for the calibration read of the executor session
  f1          the reading `F1` with the recorded calibration
  queue       the items shown to the owner, from the candidates every reader judged right, and the page
  freeze      items, checks, ids, H2 lines, private files and the counts-only record

Rules: `261223-fzh-GATES.md`, A2-1 to A2-6 as changed by A3-1 to A3-5. Only `hosts` and `fetch` use the network, and only the hosts of
`public-qa-sources.json`. No step here calls a model. Texts go to `private` paths; printed lines carry counts and codes.

  uv run --with tiktoken --directory <checkout>/eval python <abs>/public_qa.py <command> ...
"""
import argparse
import collections
import hashlib
import html.parser
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import golden_draft  # noqa: E402
import human_golden as hg  # noqa: E402
import public_qa_fetch as reader_module  # noqa: E402
import public_qa_page  # noqa: E402

FETCH_WORD = 'start fzh fetch'
QUESTION_MIN, QUESTION_MAX, ANSWER_MAX = 8, 200, 400
RUN, CONTAINMENT = 20, 0.6
SENTENCE_MIN = 10          # normalised characters; a shorter sentence reaches the containment by chance
MAX_SENTENCES = 3
SHOWN = {('dev', True): 97, ('dev', False): 28, ('test', True): 27, ('test', False): 8}
F1 = {True: 110, False: 30}
NOTES = [
    'questions from public regulator question-and-answer pages, not from the users of this site',
    '`approved` means that the owner saw the item on a one-tap page and did not object; the evidence was chosen by text overlap and one model reader',
    'published answers often quote a rule word for word, so lexical retrieval can look better than on real traffic',
    'a no-answer label means that no passage overlapped the published answer and one model reader found no answer in the four best passages; it is not a proof over the whole corpus']


def say(*parts):
    print('[public-qa]', *parts, flush=True)


def key_of(question):
    return hashlib.sha256(question.encode('utf-8')).hexdigest()


# ------------------------------------------------------------------ network steps

def load_sources(path):
    sources = hg.read_json(path)
    if sources['max_requests'] > 600 or sources['spacing_s'] < 2:
        hg.refuse('the source list passes the registered limits (600 requests, 2 seconds)')
    return sources


def started(args):
    if args.started != FETCH_WORD:
        hg.refuse(f'the owner has to type `{FETCH_WORD}` first')
    if 'private' not in Path(args.raw).absolute().parts:
        hg.refuse('the raw directory must lie under a `private` directory')


def make_reader(args, sources):
    return reader_module.Reader(args.raw, sources['max_requests'], sources['spacing_s'])


def cmd_hosts(args):
    started(args)
    sources = load_sources(args.sources)
    reader = make_reader(args, sources)
    found = [reader_module.check_host(reader, source) for source in sources['hosts']]
    hg.write_private(Path(args.raw) / 'hosts.json', hg.dump(found))
    for one in found:
        say(f"{one['host']}: robots {one['robots'] or 'not read'}; listed addresses disallowed {len(one['disallowed'])}; terms page {one['terms_page'] or 'none found'}; {one['blocked'] or 'not blocked'}")
    say(f'requests so far: {reader.count()}. Read the stored terms pages and write the readings file before `fetch`')


def cmd_fetch(args):
    """The readings file is {host: {"terms": "allows" | "silent" | "none found" | "forbids", "read_at": ...}}."""
    started(args)
    sources = load_sources(args.sources)
    readings = hg.read_json(args.readings)
    known = {reader_module.address(row['source_url']) for row in golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))}
    reader, chosen, summary = make_reader(args, sources), [], {}
    for source in sources['hosts']:
        reading = readings.get(source['host'], {}).get('terms')
        good = (source['needs_terms'],) if source.get('needs_terms') else ('allows', 'silent', 'none found')
        if reading in good:
            chosen.append(source)
        else:
            summary[source['host']] = {'pages': 0, 'stopped': 'terms not read' if reading is None else 'host_not_allowed'}
    hosts = reader_module.crawl(reader, chosen, known, sources.get('technical_titles'))
    summary.update({name: host.counts for name, host in hosts.items()})
    pages = [page for host in hosts.values() for page in host.pages]
    for name, counts in summary.items():
        say(f'{name}: {counts}')
    hg.write_private(Path(args.raw) / 'pages.json', hg.dump({'pages': pages, 'hosts': summary, 'requests': reader.count()}))
    say(f'pages {len(pages)} ({sum(page["technical"] for page in pages)} technical); requests {reader.count()} of {sources["max_requests"]}')


# ------------------------------------------------------------------ extraction

DROP_TAGS = {'script', 'style', 'head', 'nav', 'noscript', 'svg', 'button', 'select', 'form', 'iframe', 'template', 'footer'}
BLOCK_TAGS = {'p', 'div', 'li', 'section', 'article', 'blockquote', 'dd', 'dt', 'tr', 'table', 'ul', 'ol', 'dl', 'pre', 'br', 'hr', 'center', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'}


class _Lines(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lines, self.now, self.skip = [], [], []

    def cut(self):
        text = re.sub(r'[\s\u200b\ufeff]+', ' ', ''.join(self.now)).strip()
        if text:
            self.lines.append(text)
        self.now = []

    def handle_starttag(self, tag, attrs):
        if tag in DROP_TAGS:
            self.skip.append(tag)
        elif tag in BLOCK_TAGS:
            self.cut()

    def handle_endtag(self, tag):
        if tag in self.skip:
            del self.skip[self.skip.index(tag):]
        elif tag in BLOCK_TAGS:
            self.cut()

    def handle_data(self, data):
        if not self.skip:
            self.now.append(data)


def page_lines(text, body_field=None):
    if body_field:
        rows = reader_module.json_rows(text, body_field)
        text = str(rows[0][body_field] or '') if rows else ''
    parser = _Lines()
    parser.feed(text)
    parser.cut()
    return parser.lines


NUMBER = r'(?:(?:第?[一二三四五六七八九十]{1,3}|\d{1,2})\s*[、.．）)]|（[一二三四五六七八九十\d]{1,3}）)'
ASK = re.compile(rf'^(?:{NUMBER}\s*)?(?:记者问?|问题?|提问)\s*\d*\s*[：:]\s*')
REPLY = re.compile(r'^[^：:。？?]{0,16}(?:答|答复|回答|解答|负责人|发言人)\s*[：:]\s*')
LEAD = re.compile(rf'^{NUMBER}\s*')
TAIL = re.compile(r'^(?:【?(?:打印|关闭|大中小|字体|分享|扫一扫|相关链接|相关文档|相关附件|附件|责任编辑|编辑|来源|发布日期|发布时间|上一篇|下一篇|版权所有|主办单位|网站标识码|法律声明|网站地图|联系我们)|京ICP|京公网)')
INLINE = re.compile(r'(?<=[？?。])\s*答\s*[：:]')


def pairs_of(lines):
    """[(question, answer)] as published. A page with "问" markers is read by its markers alone; on any other page a line
    that ends with a question mark is a question. The answer is the text up to the next question or the page's footer."""
    flat = [part.strip() for line in lines for part in re.sub(INLINE, '\n答：', line).split('\n')]
    marked = any(ASK.match(line) for line in flat)
    out, question, answer, asking = [], None, [], False

    def close():
        text = '\n'.join(answer).strip()
        if question and text:
            out.append((question, text))

    for line in flat:
        if TAIL.match(line):
            close()
            question, answer, asking = None, [], False
            continue
        is_question = bool(ASK.match(line)) if marked else line.endswith(('？', '?')) and len(line) <= 2 * QUESTION_MAX
        if is_question:
            close()
            question, answer = (ASK.sub('', line) if marked else LEAD.sub('', line)).strip(), []
            asking = marked and not question.endswith(('？', '?'))
        elif question is not None:
            if REPLY.match(line):
                asking = False
                line = REPLY.sub('', line, count=1).strip()
            elif asking and not answer and line.endswith(('？', '?')):
                question, asking = question + line, False
                continue
            if line:
                answer.append(line)
    close()
    return out


def cmd_extract(args):
    fetched = hg.read_json(Path(args.raw) / 'pages.json')
    reader = reader_module.Reader(args.raw, 0, 2.0)
    pairs, empty = [], collections.Counter()
    for page in fetched['pages']:
        stored = reader.path(page['url'])
        if not stored.exists():
            hg.refuse('a page of the list is not stored')
        found = pairs_of(page_lines(reader_module.decode(stored.read_bytes()), page.get('body')))
        empty[page['host']] += not found
        pairs += [{'question': q, 'answer': a, 'url': page['url'], 'title': page['title'], 'host': page['host'], 'publisher': page['publisher'], 'technical': page['technical']} for q, a in found]
    hg.write_private(args.out, hg.dump_lines(pairs))
    for host in dict.fromkeys(page['host'] for page in fetched['pages']):
        say(f"{host}: {sum(p['host'] == host for p in fetched['pages'])} pages, {sum(p['host'] == host for p in pairs)} pairs, {empty[host]} pages without a pair")


# ------------------------------------------------------------------ evidence by overlap

def trigrams(text):
    return {text[i:i + 3] for i in range(len(text) - 2)}


def cut_answer(answer):
    """The published answer cut at a sentence end to at most 400 characters; None when its first sentence is longer."""
    if len(answer) <= ANSWER_MAX:
        return answer
    ends = [match.end() for match in re.finditer(r'[。！？!?；][”’」』）]*|\n', answer[:ANSWER_MAX + 1]) if match.end() <= ANSWER_MAX]
    return answer[:ends[-1]].strip() or None if ends else None


class Evidence:
    """Overlap of a published answer with every passage of the corpus, on normalised text."""

    def __init__(self, passages):
        from rag_eval.matching import normalize_text
        self.norm = normalize_text
        self.passages = [one for one in passages if one['language'] == 'zh']
        self.texts = [normalize_text(one['text']) for one in self.passages]
        self.grams = collections.defaultdict(list)
        self.sentences, self.by_gram = [], collections.defaultdict(list)
        for number, (one, text) in enumerate(zip(self.passages, self.texts)):
            for start in range(len(text) - 9):
                self.grams[text[start:start + 10]].append((number, start))
            for index, (part, tap) in enumerate(hg.segments_of(one['text'])):
                flat = normalize_text(part) if tap else ''
                if len(flat) >= SENTENCE_MIN:
                    grams = trigrams(flat)
                    for gram in grams:
                        self.by_gram[gram].append(len(self.sentences))
                    self.sentences.append((number, index, part, flat, len(grams)))

    def overlap(self, answer):
        """{passage number: (longest shared run as text, best containment, {sentence number: containment})}"""
        flat = self.norm(answer)
        runs = {}
        for start in range(len(flat) - 9):
            for number, at in self.grams.get(flat[start:start + 10], ()):
                text = self.texts[number]
                if start and at and flat[start - 1] == text[at - 1]:
                    continue  # the run began one character earlier and is counted there
                length = 10
                while start + length < len(flat) and at + length < len(text) and flat[start + length] == text[at + length]:
                    length += 1
                if length > len(runs.get(number, '')):
                    runs[number] = flat[start:start + length]
        hits = collections.Counter(sentence for gram in trigrams(flat) for sentence in self.by_gram.get(gram, ()))
        scores = collections.defaultdict(dict)
        for sentence, shared in hits.items():
            scores[self.sentences[sentence][0]][sentence] = shared / self.sentences[sentence][4]
        return {number: (runs.get(number, ''), max(scores[number].values(), default=0.0), scores[number]) for number in set(runs) | set(scores)}

    def judge(self, answer, question, terms):
        """(kind, evidence) of a cut answer. `answerable`: some passage outside TRAIN reaches a limit and its quote or
        section shares a specific term with the question. `below`: no passage of any group reaches a limit."""
        found = self.overlap(answer)
        able = {number: one for number, one in found.items() if len(one[0]) >= RUN or one[1] >= CONTAINMENT}
        if not able:
            return 'below', None
        usable = [number for number in able if self.passages[number]['split'] != 'train']
        if not usable:
            return 'train_evidence', None
        for number in sorted(usable, key=lambda one: (-max(able[one][1], len(able[one][0]) >= RUN), -len(able[one][0]), one)):
            run, _, scores = able[number]
            picked = [(score, sentence) for sentence, score in scores.items() if score >= CONTAINMENT or (len(run) >= RUN and self._touches(self.sentences[sentence][3], run))]
            picked = sorted(sorted(picked, key=lambda one: (-one[0], one[1]))[:MAX_SENTENCES], key=lambda one: one[1])
            one = self.passages[number]
            if picked and terms.shared(question, ''.join(self.sentences[sentence][2] for _, sentence in picked) + '\n' + one['heading']):
                return 'answerable', {'md_path': one['md_path'], 'heading': one['heading'], 'half': one['split'], 'pid': one['pid'],
                                      'segments': [self.sentences[sentence][1] for _, sentence in picked]}
        return 'no_question_term', None

    @staticmethod
    def _touches(sentence, run):
        """A sentence that holds the run, lies in it, or shares at least ten characters at one of its ends."""
        return run in sentence or sentence in run or any(run[:n] == sentence[-n:] or run[-n:] == sentence[:n] for n in range(10, min(len(run), len(sentence)) + 1))


# Words that make a shared run unspecific: function words, question words and the stock words of the whole field.
PLAIN = ('如何|怎么|怎样|什么|哪些|哪个|是否|能否|可否|为何|为什么|应当|应该|应|可以|可|需要|需|必须|不得|不|进行|属于|作为|包括|其他|以及|或者|或|和|与|及|对于|对|关于|有关|相关|按照|按|根据|依据'
         '|通过|由于|因此|如果|但|并|在|于|的|了|是|为|之|其|该|本|此|这|那|等|中|时|后|前|内|上|下|将|被|由|从|到|自|已|已经|以|所|个|年|月|日|请问|问|情况|规定|要求|处理|会计处理|会计准则|企业会计准则|企业会计|企业|公司'
         '|会计|准则|财务报表|确认|计量|适用|执行|实施|问题|方面|工作|管理|办法|通知|主要|具体')
PLAIN_RUN = re.compile(rf'(?:{"|".join(sorted(PLAIN.split("|"), key=len, reverse=True))})+')
KIND = '准则|办法|规定|条例|制度|指引|规则|规范|解释|通知|意见|细则|标准|公告|方案|指南|决定|规划|法'
MARKED = re.compile(r'《([^《》]+(?:〈[^〉]*〉[^《》]*)?)》')
KIND_ONLY = re.compile(rf'(?:新|原|本|该|暂行|试行|管理|实施|修订|征求意见)*(?:{KIND})(?:稿)?(?:[（(][^）)]*[）)])?')
NUMBERED_RULE = re.compile(r'第[一二三四五六七八九十百零〇\d]+[条号]|[〔\[﹝（(]\d{4}[〕\]﹞）)]\s*\d+\s*号')
INSTITUTIONS = ('中国人民银行', '人民银行', '国家金融监督管理总局', '金融监管总局', '银保监会', '银监会', '保监会', '中国证监会', '证监会', '财政部', '国家外汇管理局', '外汇局', '国家税务总局',
                '税务总局', '审计署', '国资委', '上海证券交易所', '深圳证券交易所', '北京证券交易所', '全国股转公司', '中国结算', '中国银行间市场交易商协会', '中国证券业协会', '中国证券投资基金业协会')
SAME = {'证监会': '中国证券监督管理委员会', '中国证监会': '中国证券监督管理委员会', '财政部': '中国财政部会计司'}
NAMED_RULE = re.compile(rf'([\u4e00-\u9fff]{{2,20}}?)(?:{KIND[:-2]})')


class Terms:
    """What the private source list names, and what a question names."""

    def __init__(self, names, publishers=()):
        from rag_eval.matching import normalize_text
        self.norm = normalize_text
        self.names = {normalize_text(re.sub(r'[（(]试行[）)]', '', one)) for one in names} | {normalize_text(one) for one in publishers}
        self.names = {one for one in self.names if len(one) >= 4}
        tails = {normalize_text(part) for one in names for part in re.split(r'——|—', one)[1:]}
        self.words = {one for one in self.names | tails if len(one) >= 2 and not PLAIN_RUN.fullmatch(one)}

    def shared(self, question, text):
        """A3-1, rule 3: a numbered rule, a name in title marks, a term of the source list, or a common run of at least four
        characters that still holds two characters in a row once the plain words are taken out."""
        ours, theirs = self.norm(question), self.norm(text)
        numbers = {self.norm(one) for one in NUMBERED_RULE.findall(question)}
        if any(re.search(rf'{re.escape(one)}', theirs) for one in numbers):
            return True
        if any(self.norm(one) in theirs for one in MARKED.findall(question) if not KIND_ONLY.fullmatch(one.strip())):
            return True
        if any(one in ours and one in theirs for one in self.words):
            return True
        for start in range(len(ours) - 3):
            length = 4
            if ours[start:start + 4] not in theirs or (start and ours[start - 1:start + 4] in theirs):
                continue  # no shared run, or one that began earlier
            while start + length < len(ours) and ours[start:start + length + 1] in theirs:
                length += 1
            if any(len(piece) >= 2 for piece in PLAIN_RUN.sub(' ', ours[start:start + length]).split()):
                return True
        return False

    def subjects(self, question):
        """The rules, documents and institutions a question names, normalised."""
        found = {one.strip() for one in MARKED.findall(question) if not KIND_ONLY.fullmatch(one.strip())}
        bare = MARKED.sub(' ', question)
        found |= {name for name in INSTITUTIONS if name in bare}
        for match in NAMED_RULE.finditer(bare):
            pieces = [piece for piece in PLAIN_RUN.sub(' ', match.group(1)).split() if len(piece) >= 2]
            if pieces and match.group(1).endswith(pieces[-1]):
                found.add(pieces[-1].removeprefix('新') if len(pieces[-1]) > 2 else pieces[-1])
        return {self.norm(re.sub(r'[（(]试行[）)]', '', one)) for one in found}

    def listed(self, subject):
        subject = self.norm(SAME.get(subject, subject))
        return any(subject in name or name in subject for name in self.names | self.words)


def source_terms(corpus):
    manifest = golden_draft.load_manifest(os.path.join(corpus, 'manifest.csv'))
    meta, titles = hg.load_meta(corpus), hg.corpus_keys.load_titles(os.path.join(corpus, 'work'))
    names = {name for row in manifest for title in [hg.doc_title(row, meta.get(row['md_path'], {}), titles)] for name in (MARKED.findall(title) or [title])}
    return Terms(names, {'中国证券监督管理委员会', '中国财政部会计司'})


DEICTIC = re.compile(rf'(?:本|该|此|上述|前述|这[一些个项份]?)(?:次|{KIND})|上述|前述|此次|本次|这次|这些|这一|这项|该[文件项]')
STOCK = re.compile(r'背景|主要内容|主要(?:修订|修改|变化|考虑|思路|举措|措施|特点|亮点)|下一步|总体(?:思路|考虑|要求|框架)|基本原则|重[要大]意义|(?:起草|制定|修订|修改)(?:的)?(?:过程|原则|依据|思路|目的|意义)'
                   r'|贯彻(?:落实|实施|执行)|(?:出台|制定|修订|起草|印发|发布)(?:了|的)?(?:目的|意义|初衷|原因)|为什么要?(?:出台|制定|修订|起草|印发|发布)|(?:征求意见|意见采纳)(?:的)?情况')


def page_dependent(question):
    """A3-3: a deictic or kind-only subject without a proper name, or a stock question about the page's own document."""
    if STOCK.search(question):
        return True
    marked = MARKED.findall(question)
    if any(not KIND_ONLY.fullmatch(one.strip()) for one in marked) or NUMBERED_RULE.search(question):
        return False
    return bool(marked) or bool(DEICTIC.search(question))


def cmd_candidates(args):
    from rag_eval.matching import normalize_text
    from rag_eval.near_dup import near_duplicates
    from rag_eval.review_queue import detect_language, mask_text
    pairs = golden_draft.read_jsonl(args.pairs)
    if not pairs:
        hg.refuse('no pair was extracted')
    old = golden_draft.read_jsonl(args.golden_v1)
    if not old:
        hg.refuse('the golden v1 file holds no item (check H4-4 needs it)')
    manifest = golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))
    addresses = {reader_module.address(row['source_url']) for row in manifest}
    corpus = [text for text in (Path(args.corpus, row['md_path']).read_text(encoding='utf-8', errors='replace') for row in manifest) if re.search(r'[\u4e00-\u9fff]', text)]
    corpus = '\n'.join(normalize_text(text) for text in corpus)
    dropped, passed = collections.Counter(), []
    for pair in pairs:
        question, answer = pair['question'], pair['answer']
        flat = normalize_text(question)
        if page_dependent(question):
            dropped['page_dependent'] += 1
        elif detect_language(question) != 'zh':
            dropped['language'] += 1
        elif not QUESTION_MIN <= len(question) <= QUESTION_MAX:
            dropped['length'] += 1
        elif mask_text(question) != question or mask_text(answer) != answer:
            dropped['pii'] += 1
        elif reader_module.address(pair['url']) in addresses or flat in corpus:
            dropped['source_in_corpus'] += 1
        elif cut_answer(answer) is None:
            dropped['answer_long'] += 1
        else:
            passed.append({**pair, 'answer': cut_answer(answer)})
    twins = collections.defaultdict(list)
    for left, right, _ in near_duplicates([(('old', n), one['question']) for n, one in enumerate(old)] + [(('new', n), one['question']) for n, one in enumerate(passed)]):
        twins[right].append(left)
    evidence, terms = Evidence(hg.all_passages(manifest, args.corpus)), source_terms(args.corpus)
    kept, out = set(), []
    for number, pair in enumerate(passed):
        if any(left[0] == 'old' or left in kept for left in twins[('new', number)]):
            dropped['duplicate'] += 1
            continue
        kept.add(('new', number))
        kind, found = evidence.judge(pair['answer'], pair['question'], terms)
        if kind == 'below':
            subjects = terms.subjects(pair['question'])
            kind = 'between' if not subjects or any(terms.listed(one) for one in subjects) else 'no_answer'
        if kind not in ('answerable', 'no_answer'):
            dropped[kind] += 1
            continue
        out.append({'key': key_of(pair['question']), 'question': pair['question'], 'answer': pair['answer'], 'url': pair['url'], 'host': pair['host'], 'technical': pair['technical'],
                    'answerable': kind == 'answerable', 'evidence': found, 'half': found['half'] if found else None, 'it_unread': False})
    out = with_halves(out, F1[False])
    hg.write_private(args.out, hg.dump_lines(out))
    say(f'pairs {len(pairs)}; candidates {len(out)}; dropped {dict(sorted(dropped.items()))}')
    for host in dict.fromkeys(pair['host'] for pair in pairs):
        for technical in (True, False):
            mine = [one for one in out if one['host'] == host and one['technical'] == technical]
            say(f"  {host} {'technical' if technical else 'press'}: pairs {sum(p['host'] == host and p['technical'] == technical for p in pairs)}, answerable {sum(o['answerable'] for o in mine)}, no answer {sum(not o['answerable'] for o in mine)}")


def counted(candidates):
    """Answerable candidates in the order of the question hash, at most two for one evidence passage; all no-answer ones."""
    taken, out = collections.Counter(), []
    for one in sorted(candidates, key=lambda one: one['key']):
        if one['answerable']:
            taken[one['evidence']['pid']] += 1
            if taken[one['evidence']['pid']] > hg.PER_PASSAGE:
                continue
        out.append(one)
    return out


def cmd_sample(args):
    """A3-5: 20 answerable candidates drawn with seed 42 over the question hashes, with quote and passage, to a private file."""
    answerable = {one['key']: one for one in golden_draft.read_jsonl(args.candidates) if one['answerable']}
    drawn = hg.random.Random(hg.SEED).sample(sorted(answerable), min(20, len(answerable)))
    passages = {one['pid']: one for one in hg.all_passages(golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv')), args.corpus)}
    rows = []
    for number, key in enumerate(drawn, 1):
        one = answerable[key]
        parts = hg.segments_of(passages[one['evidence']['pid']]['text'])
        rows.append({'number': number, 'key': key, 'question': one['question'], 'answer': one['answer'], 'quotes': [parts[index][0] for index in one['evidence']['segments']],
                     'document': one['evidence']['md_path'], 'passage': passages[one['evidence']['pid']]['text']})
    hg.write_private(args.out, hg.dump_lines(rows))
    say(f'calibration sample: {len(rows)} of {len(answerable)} answerable candidates')


def cmd_f1(args):
    """Calibration file: JSON Lines {key, correct: true or false}, one line per item of the sample."""
    candidates = golden_draft.read_jsonl(args.candidates)
    sample = [one['key'] for one in golden_draft.read_jsonl(args.sample)]
    marks = {one['key']: one['correct'] for one in golden_draft.read_jsonl(args.calibration)}
    if set(marks) != set(sample) or any(not isinstance(one, bool) for one in marks.values()):
        hg.refuse('the calibration file does not hold one true or false for each item of the sample')
    count = collections.Counter((one['half'], one['answerable']) for one in counted(candidates))
    before = collections.Counter((one['half'], one['answerable']) for one in candidates)
    passages = {half: len({one['evidence']['pid'] for one in candidates if one['answerable'] and one['half'] == half}) for half in hg.HALVES}
    correct = sum(marks.values())
    said = f"DEV answerable {count[('dev', True)]}, DEV no answer {count[('dev', False)]}; TEST {count[('test', True)]} and {count[('test', False)]}"
    say(f'calibration: {correct} of {len(marks)} correct (read by a model session, not by a person)')
    say(f"before the limit of two per passage: DEV answerable {before[('dev', True)]}, TEST {before[('test', True)]}; distinct evidence passages: DEV {passages['dev']}, TEST {passages['test']}")
    supply = count[('dev', True)] >= F1[True] and count[('dev', False)] >= F1[False]
    say(f"F1: {'PASS' if supply else 'FAIL'} ({said})")
    if correct < 14:
        say('stop: the calibration is below 14 of 20')
    if not supply or correct < 14:
        sys.exit(10)


def with_halves(candidates, dev_places):
    """Seeded only by the questions: the sha256 of the question orders everything; no-answer items fill DEV first."""
    ordered, filled = sorted(candidates, key=lambda one: one['key']), 0
    for one in ordered:
        if not one['answerable']:
            one['half'] = 'dev' if filled < dev_places else 'test'
            filled += 1
    return ordered


# ------------------------------------------------------------------ the owner's queue

def cmd_queue(args):
    """Verdicts: JSON Lines {key, right: true or false}, one per candidate read. A candidate without one is not shown."""
    candidates = {one['key']: one for one in golden_draft.read_jsonl(args.candidates)}
    verdicts = {}
    for one in golden_draft.read_jsonl(args.verdicts):
        if one['key'] not in candidates or one['key'] in verdicts or not isinstance(one['right'], bool):
            hg.refuse('a verdict names no candidate, stands twice or is no true or false')
        verdicts[one['key']] = one['right']
    right = with_halves([one for key, one in candidates.items() if verdicts.get(key)], SHOWN[('dev', False)])
    shown, taken = [], collections.Counter()
    for one in counted(right):
        cell = (one['half'], one['answerable'])
        if taken[cell] < SHOWN[cell]:
            taken[cell] += 1
            shown.append(one)
    if not shown:
        hg.refuse('no candidate was judged right')
    manifest = golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))
    meta, titles = hg.load_meta(args.corpus), hg.corpus_keys.load_titles(os.path.join(args.corpus, 'work'))
    names = {row['md_path']: hg.doc_title(row, meta.get(row['md_path'], {}), titles) for row in manifest}
    passages = {one['pid']: one for one in hg.all_passages(manifest, args.corpus)}
    items = []
    for one in shown:
        block = None
        if one['answerable']:
            parts = hg.segments_of(passages[one['evidence']['pid']]['text'])
            block = {'d': names[one['evidence']['md_path']], 's': [[text, int(index in one['evidence']['segments'])] for index, (text, _) in enumerate(parts)]}
        items.append({'key': one['key'], 'q': one['question'], 'a': one['answer'], 'p': block})
    page = public_qa_page.review_page({'sha256': hg.sha_json(shown), 'items': items})
    hg.write_private(args.out, hg.dump_lines(shown))
    hg.write_private(args.page, page)
    say(f"judged right {len(right)} of {len(verdicts)} read; shown {len(shown)}: " + ', '.join(f"{half} {'answerable' if able else 'no answer'} {taken[(half, able)]} of {need}" for (half, able), need in SHOWN.items()))
    say(f"review page: {len(page.encode('utf-8'))} bytes, sha256 {hg.sha_bytes(page.encode('utf-8'))}, queue sha256 {hg.sha_json(shown)}")


# ------------------------------------------------------------------ freeze

def cmd_freeze(args):
    from pydantic import ValidationError
    from rag_eval.golden_io import golden_sha256
    from rag_eval.split import write_manifest
    from rag_sidecar.contracts.golden import GoldenItem
    queue = golden_draft.read_jsonl(args.queue)
    known = {one['key'] for one in queue}
    decisions = {}
    for one in hg.load_bound(args.decisions, 'queue_sha256', hg.sha_json(queue))['decisions']:
        if one['key'] not in known or one['key'] in decisions or one['choice'] not in ('pass', 'fail'):
            hg.refuse('a decision names no item of the queue, stands twice or is neither pass nor fail')
        decisions[one['key']] = one['choice']
    manifest = golden_draft.load_manifest(os.path.join(args.corpus, 'manifest.csv'))
    splits = {row['md_path']: row['split'] for row in manifest}
    passages, files = {one['pid']: one for one in hg.all_passages(manifest, args.corpus)}, {}
    dropped, items = [], []
    order = sorted(queue, key=lambda one: (not one['answerable'], one['half'], one['key']))
    for serial, one in enumerate(order, 1):
        choice = decisions.get(one['key'])
        if choice != 'pass':
            dropped.append({'key': one['key'], 'reason': 'owner_failed' if choice else 'undecided'})
            continue
        fields = {'question': one['question'], 'language': 'zh', 'review_status': 'approved', 'provenance': 'historical', 'split': one['half'],
                  'answerable': one['answerable'], 'category': 'general' if one['answerable'] else 'no_answer', 'tags': ['source:public_qa', f"host:{one['host']}"]}
        if one['answerable']:
            found = one['evidence']
            path = found['md_path']
            if path not in files:
                files[path] = Path(args.corpus, path).read_text(encoding='utf-8', errors='replace')
            parts = hg.segments_of(passages[found['pid']]['text'])
            quotes = list(dict.fromkeys(parts[index][0] for index in found['segments']))
            if any(quote not in files[path] for quote in quotes):
                dropped.append({'key': one['key'], 'reason': 'quote'})
                continue
            if splits[path] != one['half']:
                dropped.append({'key': one['key'], 'reason': 'mixed_half'})
                continue
            fields.update(expected_answer=one['answer'], evidence_language='zh',
                          gold_evidence=[{'document': os.path.basename(path), 'section': found['heading'], 'quote': quote} for quote in quotes])
        elif one['it_unread']:
            fields['tags'].append('it_unread')
        kind, cell = ('hq', 'zhzh') if one['answerable'] else ('hn', 'zh')
        try:
            items.append(GoldenItem.model_validate({**fields, 'id': hg.item_id(kind, cell, serial, one['half'], 'fq1')}))
        except ValidationError:
            dropped.append({'key': one['key'], 'reason': 'contract'})
    out = Path(args.out_dir)
    for name, part in (('golden', items), *((half, [one for one in items if one.split == half]) for half in hg.HALVES)):
        hg.write_private(out / f'{name}.jsonl', hg.dump_lines([one.model_dump(mode='json') for one in part]))
    hg.write_private(out / 'dropped.jsonl', hg.dump_lines(dropped))
    write_manifest(out / 'split-manifest.json', {one.id: one.split for one in items})
    lines, said = hg.h2_lines(items)
    share = sum(not one.answerable for one in items) / max(1, len(items))
    lines.append(f"refusal share: {'inside' if 0.16 <= share <= 0.25 else 'outside'} ({share:.3f})")
    record = ['# Finance historical v1: record (quick 261223-fzh, Amendment 2)', '', 'Counts, hashes and code words only. Registered in `261223-fzh-GATES.md`.', '',
              *lines, f'counts: {said}; items {len(items)} of {len(queue)} shown',
              *(f'{name}.jsonl sha256: {golden_sha256(out / f"{name}.jsonl")}' for name in ('golden', 'dev', 'test')),
              'manifest sha256: fill in from `python -m rag_eval.golden_set bump --set-id finance-historical-v1`',
              f'queue sha256: {hg.sha_json(queue)}', f'decisions sha256: {hg.sha_bytes(Path(args.decisions).read_bytes())}',
              'readers: 1 (J-B, decision D5)', f'owner minutes: {args.owner_minutes}', f'spend: ${args.spend}', '', '| drop reason | items |', '|---|---|',
              *(f'| {reason} | {n} |' for reason, n in sorted(collections.Counter(one['reason'] for one in dropped).items())), '',
              'Printed under every table that reads this set:', '', *(f'- {note}' for note in NOTES), '']
    Path(args.record).write_text('\n'.join(record), encoding='utf-8')
    for one in lines:
        say(one)
    say(f"{said}; dropped {dict(collections.Counter(one['reason'] for one in dropped))}")


def parser():
    p = argparse.ArgumentParser(description=__doc__.split('\n', 1)[0])
    sub = p.add_subparsers(dest='command', required=True)
    for name, (run, required) in {
            'hosts': (cmd_hosts, ['sources', 'raw', 'started']), 'fetch': (cmd_fetch, ['sources', 'raw', 'started', 'readings', 'corpus']),
            'extract': (cmd_extract, ['raw', 'out']), 'candidates': (cmd_candidates, ['pairs', 'corpus', 'golden-v1', 'out']),
            'sample': (cmd_sample, ['candidates', 'corpus', 'out']), 'f1': (cmd_f1, ['candidates', 'sample', 'calibration']),
            'queue': (cmd_queue, ['candidates', 'verdicts', 'corpus', 'out', 'page']),
            'freeze': (cmd_freeze, ['queue', 'decisions', 'corpus', 'out-dir', 'record', 'owner-minutes', 'spend'])}.items():
        cmd = sub.add_parser(name)
        cmd.set_defaults(run=run)
        for flag in required:
            cmd.add_argument(f'--{flag}', required=True)
    return p


def main(argv=None):
    args = parser().parse_args(argv)
    args.run(args)


if __name__ == '__main__':
    main()
