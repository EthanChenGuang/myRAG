"""Offline tests of the public question-and-answer driver on invented text and a fake transport (no network, no model).

  uv run --directory <checkout>/eval python <abs path>/test_public_qa.py
The browser test needs node with playwright and is skipped without it.
"""
import contextlib
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import golden_draft  # noqa: E402
import human_golden as hg  # noqa: E402
import public_qa as qa  # noqa: E402
import public_qa_fetch as net  # noqa: E402
import test_human_golden as base  # noqa: E402  (fake token counter)
from rag_eval.golden_io import load_golden  # noqa: E402
from rag_eval.split import assign_split  # noqa: E402

golden_draft._ENC = base.FakeEncoding()
SIGNS = '甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳'


def word(number, size=8):
    return ''.join(SIGNS[int(ch, 16)] for ch in hashlib.sha256(str(number).encode()).hexdigest()[:size])


def run(*argv):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        qa.main([str(one) for one in argv])
    return out.getvalue()


class Site:
    """A fake transport: {address: (status, text)}; it records what was asked and when."""

    def __init__(self, pages):
        self.pages, self.asked, self.now = pages, [], 0.0

    def __call__(self, url):
        self.asked.append((url, self.now))
        answer = self.pages.get(url, (404, ''))
        if isinstance(answer, Exception):
            raise answer
        return answer[0], answer[1].encode('utf-8')

    def reader(self, root, limit=600, spacing=2.0):
        return net.Reader(root, limit, spacing, send=self, sleep=self.sleep, clock=lambda: self.now)

    def sleep(self, seconds):
        self.now += seconds


H = 'https://a.example'
SOURCE = {'host': 'a.example', 'publisher': '甲处', 'index': [{'url': H + '/list/', 'next': 'index_{n}.htm', 'max_next': 5}],
          'pages': [H + '/one.htm'], 'index_links': '^/list/[a-z]+/$', 'page_links': r'^/list/.*\d+\.htm$', 'page_titles': '答记者问'}
PAGES = {
    H + '/robots.txt': (200, 'User-agent: *\nDisallow: /list/secret\nCrawl-delay: 3\n'),
    H + '/': (200, '<a href="/law.htm">网站声明</a><a href="https://b.example/x">法律声明</a>'),
    H + '/law.htm': (200, '<p>可以转载，须注明来源。</p>'),
    H + '/list/': (200, '<a href="1.htm" title="关于木箱的答记者问">关于木箱…</a><a href="2.htm">木箱通知</a><a href="sub/">更多</a><a href="secret/9.htm">木箱答记者问</a>'
                        '<a href="https://b.example/list/7.htm">木箱答记者问</a><a href="5.htm">旧木箱答记者问</a>'),
    H + '/list/index_1.htm': (200, '<a href="3.htm">水壶答记者问</a>'),
    H + '/list/sub/': (200, '<a href="4.htm">灯答记者问</a>'),
    **{H + path: (200, '<p>问：木箱多大？</p><p>答：很大。</p>') for path in ('/one.htm', '/list/1.htm', '/list/3.htm', '/list/sub/4.htm')}}


def crawl(reader, source, known):
    host = net.crawl(reader, [source], known)[source['host']]
    return host.pages, host.counts


class Fetch(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root)

    def test_crawl_follows_the_list_only_and_keeps_its_distance(self):
        site = Site(PAGES)
        pages, counts = crawl(site.reader(self.root), SOURCE, {H + '/list/5.htm'})
        self.assertEqual({page['url'].removeprefix(H) for page in pages}, {'/one.htm', '/list/1.htm', '/list/3.htm', '/list/sub/4.htm'})
        self.assertEqual((counts['disallowed'], counts['in_corpus'], counts['stopped']), (1, 1, None))
        asked = [url for url, _ in site.asked]
        self.assertTrue(all(url.startswith(H) for url in asked))
        self.assertFalse(any('secret' in url or url.endswith(('/2.htm', '/5.htm')) for url in asked))
        times = [at for _, at in site.asked]
        self.assertTrue(all(b - a >= 3 for a, b in zip(times[1:], times[2:])))  # the crawl delay of robots.txt

    def test_two_seconds_without_a_crawl_delay_and_no_second_request_for_a_stored_page(self):
        site = Site({H + '/robots.txt': (404, ''), H + '/x': (200, '木箱'), H + '/y': (200, '木箱')})
        reader = site.reader(self.root)
        net.robots(reader, 'a.example')
        for url in (H + '/x', H + '/y', H + '/x#part'):
            reader.get(url)
        self.assertEqual([at for _, at in site.asked], [0.0, 2.0, 4.0])
        again = site.reader(self.root)
        self.assertEqual((again.get(H + '/x')[1], again.count()), ('木箱', 3))

    def test_limit_counts_every_request_of_all_runs(self):
        site = Site(PAGES)
        _, counts = crawl(site.reader(self.root, limit=4), SOURCE, set())
        self.assertEqual((counts['stopped'], len(site.asked)), ('request limit', 4))
        with self.assertRaises(net.LimitReached):
            site.reader(self.root, limit=4).get(H + '/new')

    def test_a_blocked_host_is_left_out_without_a_second_try(self):
        for answer in ((403, ''), (429, ''), (412, ''), (200, '<script>$_ts=1</script>'), (200, '<p>请输入验证码</p>'), net.HostBlocked('redirect to another host')):
            root = self.root / str(answer)[:12].replace('/', '_')
            site = Site({**PAGES, H + '/list/3.htm': answer})
            pages, counts = crawl(site.reader(root), SOURCE, set())
            self.assertEqual(pages, [])
            self.assertTrue(counts['stopped'].startswith('host_blocked'))
            self.assertEqual([url for url, _ in site.asked].count(H + '/list/3.htm'), 1)
            self.assertEqual(site.asked[-1][0], H + '/list/3.htm')

    def test_redirects(self):
        handler, request = net._SameHost(), net.urllib.request.Request(H + '/x')
        with self.assertRaises(net.Missing):
            handler.redirect_request(request, None, 302, '', {}, 'http://www.a.example/404.htm')
        with self.assertRaises(net.HostBlocked):
            handler.redirect_request(request, None, 302, '', {}, 'https://login.example/start')
        self.assertEqual(handler.redirect_request(request, None, 302, '', {}, H + '/y').full_url, H + '/y')
        with mock.patch.object(net.urllib.request, 'build_opener', return_value=mock.Mock(open=mock.Mock(side_effect=net.Missing()))):
            self.assertEqual(net.transport(H + '/x'), (404, b''))

    def test_unreadable_robots_leaves_the_host_out(self):
        site = Site({**PAGES, H + '/robots.txt': (500, '')})
        self.assertIn('robots', crawl(site.reader(self.root), SOURCE, set())[1]['stopped'])
        self.assertEqual({url for url, _ in site.asked}, {H + '/robots.txt'})

    def test_a_long_page_that_names_a_code_is_no_challenge(self):
        site = Site({H + '/x': (200, '验证码' + '木箱' * 200)})
        self.assertEqual(site.reader(self.root).get(H + '/x')[0], 200)

    def test_host_check_reads_robots_and_terms(self):
        found = net.check_host(Site(PAGES).reader(self.root), SOURCE)
        self.assertEqual((found['robots'], found['terms_url'], found['blocked']), ('read', H + '/law.htm', None))
        self.assertTrue((self.root / 'pages' / found['terms_page']).exists())

    def test_technical_pages_of_all_hosts_come_first(self):
        other = 'https://b.example'
        one = {**SOURCE, 'index_links': None, 'page_links_any': '^/list/qa/'}
        two = {'host': 'b.example', 'publisher': '丙处', 'index': [{'url': other + '/'}], 'page_links': 'htm$', 'page_titles': '答记者问|常见问题'}
        site = Site({H + '/robots.txt': (404, ''), other + '/robots.txt': (404, ''), H + '/list/': (200, '<a href="1.htm">木箱答记者问</a><a href="qa/2.htm">木箱多大</a>'),
                     other + '/': (200, '<a href="3.htm">水壶答记者问</a><a href="4.htm">水壶常见问题</a>'),
                     **{url: (200, '页') for url in (H + '/one.htm', H + '/list/1.htm', H + '/list/qa/2.htm', other + '/3.htm', other + '/4.htm')}})
        net.crawl(site.reader(self.root), [one, two], set(), '常见问题')
        self.assertEqual([url for url, _ in site.asked if url.endswith('htm') and 'index' not in url],
                         [H + '/list/qa/2.htm', other + '/4.htm', H + '/one.htm', H + '/list/1.htm', other + '/3.htm'])

    def test_a_host_that_needs_a_permission_is_left_out_without_it(self):
        private = self.root / 'private'
        corpus = private / 'corpus'
        corpus.mkdir(parents=True)
        base.build_corpus(corpus)
        (private / 's.json').write_text(json.dumps({'max_requests': 600, 'spacing_s': 2.0, 'hosts': [{**SOURCE, 'needs_terms': 'allows'}]}))
        (private / 'r.json').write_text(json.dumps({'a.example': {'terms': 'silent'}}))
        with mock.patch.object(net, 'transport', side_effect=AssertionError('a request was sent')):
            said = run('fetch', '--sources', private / 's.json', '--raw', private / 'raw', '--started', qa.FETCH_WORD, '--readings', private / 'r.json', '--corpus', corpus)
        self.assertIn('host_not_allowed', said)

    def test_json_listing(self):
        source = {'host': 'a.example', 'publisher': '乙处', 'index': [{'url': H + '/i.json'}], 'json_page': H + '/d_{docId}.json', 'json_title': 't', 'json_body': 'b', 'page_titles': '答记者问'}
        site = Site({H + '/i.json': (200, json.dumps({'data': {'rows': [{'docId': 7, 't': '木箱答记者问'}, {'docId': 8, 't': '通知'}]}})),
                     H + '/d_7.json': (200, json.dumps({'data': {'b': '<p>问：木箱多大？</p><p>答：很大。</p>'}}))})
        pages, _ = crawl(site.reader(self.root), source, set())
        self.assertEqual([page['url'] for page in pages], [H + '/d_7.json'])
        text = net.decode(site.reader(self.root).path(H + '/d_7.json').read_bytes())
        self.assertEqual(qa.pairs_of(qa.page_lines(text, 'b')), [('木箱多大？', '很大。')])

    def test_no_request_without_the_word_or_a_reading(self):
        private = self.root / 'private'
        private.mkdir()
        (private / 's.json').write_text(json.dumps({'max_requests': 600, 'spacing_s': 2.0, 'hosts': [SOURCE]}))
        with mock.patch.object(net, 'transport', side_effect=AssertionError('a request was sent')):
            with self.assertRaises(SystemExit):
                run('hosts', '--sources', private / 's.json', '--raw', private / 'raw', '--started', 'yes')
            corpus = private / 'corpus'
            corpus.mkdir()
            base.build_corpus(corpus)
            for reading in ({}, {'a.example': {'terms': 'forbids'}}):
                (private / 'r.json').write_text(json.dumps(reading))
                run('fetch', '--sources', private / 's.json', '--raw', private / 'raw', '--started', qa.FETCH_WORD, '--readings', private / 'r.json', '--corpus', corpus)
            self.assertEqual(hg.read_json(private / 'raw' / 'pages.json')['requests'], 0)

    def test_committed_source_list(self):
        sources = qa.load_sources(HERE / 'public-qa-sources.json')
        self.assertEqual([one['host'] for one in sources['hosts']], ['kjs.mof.gov.cn', 'www.csrc.gov.cn', 'www.pbc.gov.cn', 'www.nfra.gov.cn'])
        self.assertLessEqual(sum(one['max_requests'] for one in sources['hosts']), 600)
        for one in sources['hosts']:
            for url in [row['url'] for row in one['index']] + one.get('pages', []):
                self.assertTrue(url.startswith(f"https://{one['host']}/"))


class Extract(unittest.TestCase):
    def test_marked_page(self):
        page = '<head><title>x</title></head><nav>问：菜单？</nav><p>一、问：木箱多大？</p><p>答：很大。难道不是吗？</p><p>是的。</p><p>记者：请介绍水壶。</p><p>有关负责人：水壶是绿的。</p><p>来源：甲处</p><p>其他</p>'
        self.assertEqual(qa.pairs_of(qa.page_lines(page)), [('木箱多大？', '很大。难道不是吗？\n是的。'), ('请介绍水壶。', '水壶是绿的。')])

    def test_inline_and_split_question(self):
        self.assertEqual(qa.pairs_of(['问：木箱多大？答：很大。']), [('木箱多大？', '很大。')])
        self.assertEqual(qa.pairs_of(['问：某处有一个木箱。', '它应当放在哪里？', '答：北边。']), [('某处有一个木箱。它应当放在哪里？', '北边。')])

    def test_page_without_markers_and_question_without_answer(self):
        self.assertEqual(qa.pairs_of(['开头', '1. 木箱多大？', '很大。', '（二）水壶呢？', '打印', '页脚']), [('木箱多大？', '很大。')])

    def test_answer_is_cut_at_a_sentence_end(self):
        self.assertEqual(qa.cut_answer('短句。'), '短句。')
        cut = qa.cut_answer('木箱很大。' * 100)
        self.assertEqual((len(cut), cut[-1]), (400, '。'))
        self.assertIsNone(qa.cut_answer('木' * 500 + '。'))


class Rules(unittest.TestCase):
    def test_page_dependent(self):
        for text in ('《通知》的主要内容是什么？', '《暂行办法》适用于谁？', '本准则何时施行？', '这些规定怎么用？', '请介绍一下修订的背景。', '《蓝木箱登记办法》出台的背景是什么？',
                     '下一步有哪些工作安排？', '为什么要制定《蓝木箱登记办法》？', '上述木箱怎么登记？', '如何做好贯彻落实工作？'):
            self.assertTrue(qa.page_dependent(text), text)
        for text in ('蓝木箱在三月登记吗？', '《蓝木箱登记办法》适用于木桶吗？', '按照第21号准则，该准则对木箱怎么规定？', '蓝木箱登记办法允许木桶吗？'):
            self.assertFalse(qa.page_dependent(text), text)

    def test_specific_terms(self):
        terms = qa.Terms({'蓝木箱第7号——水壶', '木桶管理办法'})
        for question, text in (('第21号规则怎么用？', '按照第21号的要求。'), ('《木桶管理办法》怎么用？', '依《木桶管理办法》办理。'), ('水壶放在哪里？', '水壶在北边。'), ('绿色陶罐放哪里？', '绿色陶罐在南边。')):
            self.assertTrue(terms.shared(question, text), question)
        for question, text in (('企业应当如何进行会计处理？', '企业应当进行会计处理。'), ('陶罐怎么放？', '木箱要登记。'), ('《办法》怎么用？', '依《办法》办理。'), ('第21号怎么用？', '第2号怎么办。')):
            self.assertFalse(terms.shared(question, text), question)

    def test_subjects(self):
        terms = qa.Terms({'企业会计准则第7号——水壶', '木桶管理办法'}, {'中国证券监督管理委员会'})
        self.assertEqual(terms.subjects('《陶罐登记办法（试行）》适用于谁？'), {'陶罐登记办法'})
        self.assertEqual(terms.subjects('企业如何适用新水壶准则？'), {'水壶'})
        self.assertIn('中国人民银行', terms.subjects('中国人民银行怎么发放木箱？'))
        self.assertEqual(terms.subjects('木箱怎么放？'), set())
        self.assertTrue(terms.listed('水壶') and terms.listed('木桶管理办法') and terms.listed('证监会'))
        self.assertFalse(terms.listed('陶罐登记办法') or terms.listed('中国人民银行'))


class Flow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp())
        cls.addClassCleanup(shutil.rmtree, cls.tmp)
        cls.p = cls.tmp / 'private'
        cls.corpus = cls.p / 'corpus'
        (cls.corpus / 'md').mkdir(parents=True)
        (cls.corpus / 'meta').mkdir()
        (cls.corpus / 'work' / 'lists').mkdir(parents=True)
        rows = []
        cls.sentence = {}
        for number, split in enumerate(['dev'] * 6 + ['test'] * 2 + ['train']):
            path = f'md/{number}.md'
            parts = []
            for part in range(20):
                own = f'{word((split, number, part), 40)}应当登记'
                cls.sentence[(split, number, part)] = own
                parts.append(f'# 第{part}节\n\n{own}。' + ''.join(word((number, part, n), 30) + '。' for n in range(6)))
            text = '\n\n'.join(parts) + '\n'
            (cls.corpus / path).write_text(text, encoding='utf-8')
            rows.append({'group_id': f'g{number}', 'language': 'zh', 'doc_kind': 'standard_material', 'source_key': f'k{number}', 'fiscal_year': '2020', 'md_path': path,
                         'source_row': 'C-12', 'source_url': f'http://A.example/{number}', 'split': split, 'sha256_md': hashlib.sha256(text.encode()).hexdigest()})
            (cls.corpus / 'meta' / f'{number}.json').write_text(json.dumps({'md_path': path, 'issuer': f'《蓝木箱登记办法{number}（试行）》'}))
        with open(cls.corpus / 'manifest.csv', 'w', encoding='utf-8', newline='') as handle:
            writer = hg.csv.DictWriter(handle, base.FIELDS)
            writer.writeheader()
            writer.writerows(rows)
        (cls.p / 'v1.jsonl').write_text(json.dumps({'id': 'old', 'question': '旧题里问过的红色门牌由谁来更换?'}, ensure_ascii=False) + '\n')

    def pair(self, question, answer, url='https://b.example/1', title='答记者问'):
        return {'question': question, 'answer': answer, 'url': url, 'title': title, 'host': 'b.example', 'publisher': '乙处', 'technical': True}

    def answered(self, key, number):
        return self.pair(f'{word(("q", number), 12)}和{self.sentence[key][:9]}要登记吗？', f'要的。{self.sentence[key]}，{word(("a", number), 30)}。')

    def candidates(self, pairs):
        (self.p / 'pairs.jsonl').write_text(hg.dump_lines(pairs))
        argv = ['candidates', '--pairs', self.p / 'pairs.jsonl', '--corpus', self.corpus, '--golden-v1', self.p / 'v1.jsonl', '--out', self.p / 'candidates.jsonl']
        out, code = io.StringIO(), 0
        with contextlib.redirect_stdout(out):
            try:
                qa.main([str(one) for one in argv])
            except SystemExit as stop:
                code = stop.code
        return out.getvalue(), code, golden_draft.read_jsonl(self.p / 'candidates.jsonl')

    def supply(self):
        keys = [key for key in self.sentence if key[0] != 'train']
        pairs = [self.answered(key, number) for number, key in enumerate(keys)]
        return pairs + [self.pair(f'《{word(("n", n), 12)}办法》允许申请吗？', f'{word(("na", n), 60)}。') for n in range(45)]

    def test_reasons(self):
        dev = ('dev', 0, 3)
        text = (self.corpus / 'md/0.md').read_text(encoding='utf-8').split('。')[1]
        rows = [self.answered(dev, 1), self.answered(dev, 1), self.pair('What is a box?', '木箱。'), self.pair('木箱？', '木箱。'),
                self.pair('联系 a@example.com 可以登记木箱吗？', '可以。'), self.pair('可以这样登记蓝色木箱吗？', '请写信给 a@example.com。'),
                self.pair(text, '木箱。'), self.pair('这个问题来自库里的页面吗？', '是的。', url='https://a.example/3'),
                self.pair('旧题里问过的红色门牌由谁来更换？', '某人。'), self.pair('答案第一句特别长怎么办呢？', '木' * 401),
                self.pair(f'只有训练部分能回答{self.sentence[("train", 8, 2)][:9]}吗？', self.sentence[('train', 8, 2)] + '。'),
                self.pair('没有共同词语的那种问题怎么办？', self.sentence[dev] + '。'),
                self.pair('《通知》适用于哪些木箱的登记？', self.sentence[dev] + '。'),
                self.pair('证据在四百字以后的问题怎么办？' + self.sentence[dev][:9], '木箱很大。' * 90 + self.sentence[dev] + '。'),
                self.pair('《蓝木箱登记办法2》允许水桶登记吗？', word('y', 60) + '。'), self.pair('没有写出对象的问题怎么处理？', word('w', 60) + '。'),
                self.pair('《绿陶罐看管办法》允许水桶登记吗？', word('x', 60) + '。')]
        said, code, kept = self.candidates(rows)
        for part in ("'answer_long': 1", "'between': 3", "'duplicate': 2", "'language': 1", "'length': 1", "'no_question_term': 1", "'page_dependent': 1", "'pii': 2", "'source_in_corpus': 2", "'train_evidence': 1"):
            self.assertIn(part, said)
        self.assertEqual(sorted((one['answerable'], one['half']) for one in kept), [(False, 'dev'), (True, 'dev')])
        found = next(one for one in kept if one['answerable'])['evidence']
        self.assertEqual(found['md_path'], 'md/0.md')
        self.assertFalse(any(one['question'] in said for one in rows))

    def f1(self, wrong=0):
        out, code = io.StringIO(), 0
        run('sample', '--candidates', self.p / 'candidates.jsonl', '--corpus', self.corpus, '--out', self.p / 'sample.jsonl')
        sample = golden_draft.read_jsonl(self.p / 'sample.jsonl')
        (self.p / 'marks.jsonl').write_text(hg.dump_lines([{'key': one['key'], 'correct': number >= wrong} for number, one in enumerate(sample)]))
        with contextlib.redirect_stdout(out):
            try:
                qa.main(['f1', '--candidates', str(self.p / 'candidates.jsonl'), '--sample', str(self.p / 'sample.jsonl'), '--calibration', str(self.p / 'marks.jsonl')])
            except SystemExit as stop:
                code = stop.code
        return out.getvalue(), code, sample

    def test_f1(self):
        _, _, kept = self.candidates(self.supply())
        said, code, sample = self.f1(wrong=6)
        self.assertEqual((code, len(sample)), (0, 20), said)
        self.assertIn('calibration: 14 of 20 correct', said)
        self.assertIn('F1: PASS', said)
        self.assertEqual([one['key'] for one in self.f1()[2]], [one['key'] for one in sample])
        said, code, _ = self.f1(wrong=7)
        self.assertEqual((code, 'stop:' in said), (10, True))
        one_passage = [{**one, 'evidence': {**one['evidence'], 'pid': 'same'}} if one['answerable'] else one for one in kept]
        self.assertEqual(sum(one['answerable'] for one in qa.counted(one_passage)), 2)
        (self.p / 'candidates.jsonl').write_text(hg.dump_lines([one for one in kept if one['answerable']]))
        said, code, _ = self.f1()
        self.assertEqual((code, 'F1: FAIL' in said), (10, True))

    def test_evidence_quotes_the_matching_sentence(self):
        manifest = golden_draft.load_manifest(self.corpus / 'manifest.csv')
        passages = hg.all_passages(manifest, self.corpus)
        evidence, terms = qa.Evidence(passages), qa.Terms(())
        own = self.sentence[('test', 6, 4)]
        kind, found = evidence.judge('前言。' + own[:20] + '另外的话。', own[:6] + '吗？', terms)  # a run of exactly 20
        self.assertEqual((kind, found['half']), ('answerable', 'test'))
        parts = hg.segments_of(next(one for one in passages if one['pid'] == found['pid'])['text'])
        self.assertIn(own, ''.join(parts[index][0] for index in found['segments']))
        self.assertEqual(evidence.judge('前言。' + own[:15] + '另外的话。', own[:6], terms)[0], 'below')
        self.assertEqual(evidence.judge('前言。' + own[:20] + '另外的话。', '木桶呢？', terms)[0], 'no_question_term')

    def queue(self, wrong=()):
        said, code, kept = self.candidates(self.supply())
        self.assertEqual(code, 0)
        (self.p / 'verdicts.jsonl').write_text(hg.dump_lines([{'key': one['key'], 'right': one['key'] not in wrong} for one in kept]))
        out = run('queue', '--candidates', self.p / 'candidates.jsonl', '--verdicts', self.p / 'verdicts.jsonl', '--corpus', self.corpus, '--out', self.p / 'queue.jsonl', '--page', self.p / 'review.html')
        return out, golden_draft.read_jsonl(self.p / 'queue.jsonl'), kept

    def test_queue_counts_and_page(self):
        first, _, kept = self.queue()
        self.assertIn('shown 160', first)
        out, queue, _ = self.queue(wrong={kept[0]['key']})
        self.assertNotIn(kept[0]['key'], {one['key'] for one in queue})
        for part in ('dev answerable 97 of 97', 'dev no answer 28 of 28', 'test answerable 27 of 27', 'test no answer 8 of 8'):
            self.assertIn(part, out)
        page = (self.p / 'review.html').read_text(encoding='utf-8')
        data = json.loads(page.split('id="data">')[1].split('</script>')[0])
        self.assertEqual({frozenset(one) for one in data['items']}, {frozenset({'key', 'q', 'a', 'p'})})
        self.assertTrue(all(one['p'] is None or any(mark for _, mark in one['p']['s']) for one in data['items']))
        self.assertIn("connect-src &#x27;none&#x27;", page)
        self.assertNotIn('download', page)

    def test_an_unread_candidate_is_never_shown(self):
        _, _, kept = self.queue()
        (self.p / 'verdicts.jsonl').write_text(hg.dump_lines([{'key': kept[0]['key'], 'right': True}]))
        run('queue', '--candidates', self.p / 'candidates.jsonl', '--verdicts', self.p / 'verdicts.jsonl', '--corpus', self.corpus, '--out', self.p / 'q2.jsonl', '--page', self.p / 'r2.html')
        self.assertEqual([one['key'] for one in golden_draft.read_jsonl(self.p / 'q2.jsonl')], [kept[0]['key']])

    def freeze(self, queue, decisions, sha=None):
        (self.p / 'decisions.json').write_text(json.dumps({'schema_version': 1, 'queue_sha256': sha or hg.sha_json(queue), 'decisions': decisions}))
        out = run('freeze', '--queue', self.p / 'queue.jsonl', '--decisions', self.p / 'decisions.json', '--corpus', self.corpus, '--out-dir', self.p / 'set',
                  '--record', self.tmp / 'record.md', '--owner-minutes', '40', '--spend', '0')
        return out, load_golden(self.p / 'set' / 'golden.jsonl'), golden_draft.read_jsonl(self.p / 'set' / 'dropped.jsonl')

    def test_freeze(self):
        _, queue, _ = self.queue()
        decisions = [{'key': one['key'], 'choice': 'pass'} for one in queue]
        out, items, dropped = self.freeze(queue, decisions)
        self.assertEqual((len(items), dropped), (160, []))
        self.assertIn('H2 real-ready: PASS', out)
        self.assertIn('refusal share: inside', out)
        for one in items:
            self.assertEqual(assign_split(one.id), one.split)
            self.assertRegex(one.id, r'^fq1-(hq-zhzh|hn-zh)-h-\d{4}-[0-9a-f]+$')
            self.assertEqual((one.provenance, one.review_status), ('historical', 'approved'))
            self.assertIn('source:public_qa', one.tags)
            for span in one.gold_evidence:
                self.assertIn(span.quote, (self.corpus / 'md' / span.document).read_text(encoding='utf-8'))
        record = (self.tmp / 'record.md').read_text(encoding='utf-8')
        self.assertTrue(all(note in record for note in qa.NOTES))
        self.assertFalse(any(one['question'] in record or one['answer'] in record for one in queue))
        decisions[0]['choice'] = 'fail'
        _, items, dropped = self.freeze(queue, decisions[:-1])
        self.assertEqual((len(items), sorted(one['reason'] for one in dropped)), (158, ['owner_failed', 'undecided']))
        with self.assertRaises(SystemExit):
            self.freeze(queue, decisions, sha='x')
        with self.assertRaises(SystemExit):
            self.freeze(queue, decisions + decisions[:1])

    @unittest.skipUnless(base.HAS_BROWSER, 'needs node with playwright')
    def test_browser(self):
        _, queue, _ = self.queue()
        script, shell = self.tmp / 'b.cjs', self.p / 'frame.html'
        script.write_text(BROWSER)
        done = subprocess.run(['node', str(script), str(self.p / 'review.html'), str(shell)], capture_output=True, text=True, timeout=100)
        self.assertEqual(done.returncode, 0, done.stderr)
        out = json.loads(done.stdout)
        self.assertEqual((out['requests'], out['errors']), ([], []))
        self.assertIn('第 3 题', out['kept'])
        self.assertGreater(out['marks'], 0)
        for text, nostore in out['framed']:
            export = json.loads(text)
            self.assertEqual(export['queue_sha256'], hg.sha_json(queue))
            self.assertEqual([(one['key'], one['choice']) for one in export['decisions']], [(queue[0]['key'], 'pass'), (queue[1]['key'], 'fail')])
            self.assertFalse(any(one['question'] in text for one in queue))
        self.assertTrue(out['framed'][0][1])
        self.assertLessEqual(out['width'], 390)
        _, items, _ = self.freeze(queue, json.loads(out['framed'][0][0])['decisions'])
        self.assertEqual(len(items), 1)


BROWSER = r"""
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [file, shell] = process.argv.slice(2);
  const browser = await chromium.launch();
  const out = { requests: [], errors: [], framed: [] };
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  page.on('request', (r) => { if (!r.url().startsWith('file:')) out.requests.push(r.url()); });
  page.on('pageerror', (e) => out.errors.push(String(e)));
  await page.goto('file://' + file);
  out.marks = 0;
  for (let i = 0; i < 160; i += 1) { out.marks += await page.locator('#passage mark').count(); await page.evaluate(() => document.getElementById('next').click()); if (out.marks) break; }
  out.width = await page.evaluate(() => document.documentElement.scrollWidth);
  await page.evaluate(() => { while (!document.getElementById('previous').disabled) document.getElementById('previous').click(); });
  await page.click('[data-choice=pass]');
  await page.click('[data-choice=fail]');
  await page.reload();
  out.kept = await page.textContent('#status');
  for (const allow of ['allow-scripts', 'allow-scripts allow-same-origin']) {
    fs.writeFileSync(shell, '<iframe sandbox="' + allow + '" style="width:390px;height:780px" src="file://' + file + '"></iframe>');
    const framed = await (await browser.newContext()).newPage();
    await framed.goto('file://' + shell);
    const inner = framed.frameLocator('iframe');
    await inner.locator('[data-choice=pass]').click();
    await inner.locator('[data-choice=fail]').click();
    const nostore = await inner.locator('#nostore').isVisible();
    await inner.locator('#finish').click();
    await inner.locator('#copy').click();
    await inner.locator('#export-note', { hasText: '复制' }).waitFor();
    out.framed.push([await inner.locator('#export-text').inputValue(), nostore]);
  }
  await browser.close();
  console.log(JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(1); });
"""


if __name__ == '__main__':
    unittest.main()
