"""Offline tests of human_golden.py and human_golden_pages.py on invented text (no network, no model, no corpus).

  uv run --directory <checkout>/eval python <abs path>/test_human_golden.py
The browser tests need node with playwright and are skipped without it.
"""
import contextlib
import copy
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

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import golden_draft  # noqa: E402
import human_golden as hg  # noqa: E402
import human_golden_pages as pages  # noqa: E402
from rag_eval.golden_io import load_golden  # noqa: E402
from rag_eval.split import assign_split  # noqa: E402


class FakeEncoding:
    def encode(self, text, disallowed_special=()):
        return text.split()


golden_draft._ENC = FakeEncoding()
ZH = '蓝色木箱的登记期限是每年三月的第{n}天。登记人应当在{n}号窗口提交蓝色木箱的清单。逾期没有提交的，木箱编号{n}作废。' + '木箱管理员负责核对清单并保存记录，记录保存的地点由管理员决定，任何人都可以查看记录。' * 5
EN = 'The green kettle number {n} is inspected in month {n}. An inspector signs the kettle report within {n} days. ' + 'The kettle keeper stores each signed report in the north cabinet and lists it in the kettle register. ' * 8
IT = 'La lampada rossa numero {n} viene controllata ogni mese. ' + 'Il custode conserva il registro delle lampade nella stanza a nord del palazzo. ' * 10
FIELDS = ['group_id', 'language', 'doc_kind', 'source_key', 'fiscal_year', 'md_path', 'source_row', 'source_url', 'split', 'sha256_md']


def build_corpus(root):
    (root / 'work' / 'lists').mkdir(parents=True)
    (root / 'meta').mkdir()
    rows, number = [], 0
    for language, template, per_half in (('zh', ZH, {'dev': 3, 'test': 2, 'train': 1}), ('en', EN, {'dev': 2, 'test': 2, 'train': 1}), ('it', IT, {'dev': 1, 'test': 1, 'train': 1})):
        for split, count in per_half.items():
            for _ in range(count):
                number += 1
                path = f'md/{language}/F/{number:04d}.md'
                parts = []
                for part in range(1, 25):
                    head = f'第{"一二三四五六七八九十"[part % 10]}章 木箱{part}' if language == 'zh' else f'{part}. Part {part}'
                    parts.append(f'# {head}\n\n' + template.format(n=number * 100 + part))
                text = '\n\n'.join(parts) + '\n'
                (root / path).parent.mkdir(parents=True, exist_ok=True)
                (root / path).write_text(text, encoding='utf-8')
                rows.append({'group_id': f'g{number}', 'language': language, 'doc_kind': 'authority_report', 'source_key': f'k{number}', 'fiscal_year': '2020',
                             'md_path': path, 'source_row': 'C-12', 'source_url': f'https://example.org/{number}', 'split': split,
                             'sha256_md': hashlib.sha256(text.encode()).hexdigest()})
                (root / 'meta' / f'{number}.json').write_text(json.dumps({'md_path': path, 'issuer': f'Office {number}'}))
    with open(root / 'manifest.csv', 'w', encoding='utf-8', newline='') as handle:
        writer = hg.csv.DictWriter(handle, FIELDS)
        writer.writeheader()
        writer.writerows(rows)


def run(*argv):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        hg.main([str(one) for one in argv])
    return out.getvalue()


class Base(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp())
        cls.p = cls.tmp / 'private'
        cls.corpus = cls.p / 'corpus'
        cls.corpus.mkdir(parents=True)
        build_corpus(cls.corpus)
        run('topics', '--corpus', cls.corpus, '--english', 'yes', '--out', cls.p / 'topics.json')
        cls.topics = hg.read_json(cls.p / 'topics.json')
        (cls.p / 'v1.jsonl').write_text(json.dumps({'id': 'old1', 'question': '旧题里问过的红色门牌由谁来更换?'}, ensure_ascii=False) + '\n')

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp)

    def questions(self):
        """One question a place: distinct invented wording from the place's own number."""
        out, number = [], 0
        for card in self.topics['cards']:
            for slot in range(1, card['quota'] + 1):
                number += 1
                tail = hashlib.sha256(str(number).encode()).hexdigest()
                words = ''.join('甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳'[int(ch, 16)] for ch in tail[:24])
                out.append({'card': card['id'], 'slot': slot, 'question': f'{words}的木箱清单什么时候交？', 'written_at': None})
        return out

    def intake(self, questions, *extra, name='intake.json'):
        (self.p / 'questions.json').write_text(json.dumps({'schema_version': 1, 'topics_sha256': hg.sha_json(self.topics), 'questions': questions}, ensure_ascii=False))
        return run('intake', '--questions', self.p / 'questions.json', '--topics', self.p / 'topics.json', '--golden-v1', self.p / 'v1.jsonl', '--out', self.p / name, *extra)

    def freeze(self, decisions, *extra):
        pool = golden_draft.read_jsonl(self.p / 'pool.jsonl')
        (self.p / 'decisions.json').write_text(json.dumps({'schema_version': 1, 'pool_sha256': hg.sha_json(pool), 'decisions': decisions}, ensure_ascii=False))
        out = run('freeze', '--questions', self.p / 'questions.json', '--intake', self.p / 'intake.json', '--pool', self.p / 'pool.jsonl', '--decisions', self.p / 'decisions.json',
                  '--corpus', self.corpus, '--out-dir', self.p / 'set', '--record', self.tmp / 'record.md', '--owner-minutes', '150', '--spend', '0', *extra)
        return out, load_golden(self.p / 'set' / 'golden.jsonl'), golden_draft.read_jsonl(self.p / 'set' / 'dropped.jsonl')

    def make_pool(self, *extra):
        self.intake(self.questions())
        run('pool', '--intake', self.p / 'intake.json', '--corpus', self.corpus, '--out', self.p / 'pool.jsonl', *extra)
        manifest = golden_draft.load_manifest(self.corpus / 'manifest.csv')
        return golden_draft.read_jsonl(self.p / 'pool.jsonl'), hg.page_passages(golden_draft.read_jsonl(self.p / 'pool.jsonl'), manifest, self.corpus)

    def mark(self, passages, language, split, number):
        found = [pid for pid, one in sorted(passages.items()) if (one['language'], one['split']) == (language, split)]
        pid = found[number % len(found)]
        return {'pid': pid, 'segment': next(i for i, part in enumerate(passages[pid]['segments']) if part[1])}

    def decide(self, pool, passages):
        out = []
        for number, line in enumerate(pool):
            one = {'key': line['key'], 'choice': 'no_answer', 'decided_at': None}
            if line['section'] in ('zh', 'en'):
                one.update(choice='evidence', evidence=[self.mark(passages, line['section'], line['half'], number)], answer='三月交。')
            out.append(one)
        return out


class Flow(Base):
    def test_registered_counts(self):
        total = {half: sum(card['quota'] for card in self.topics['cards'] if card['half'] == half) for half in hg.HALVES}
        self.assertEqual(total, {'dev': 114, 'test': 26})
        self.assertEqual(sum(card['quota'] for card in self.topics['cards'] if card['section'] == 'en'), 36)
        manifest = golden_draft.load_manifest(self.corpus / 'manifest.csv')
        without = hg.build_topics(manifest, self.corpus, False)
        self.assertNotIn('en', {card['section'] for card in without['cards']})
        self.assertEqual(sum(card['quota'] for card in without['cards']), 140)

    def test_quota_never_passes_two_per_passage(self):
        self.assertEqual(hg.share_out({'a': 1, 'b': 3}, 7), {'a': 1, 'b': 6})
        with self.assertRaises(ValueError):
            hg.share_out({'a': 1, 'b': 3}, 8)

    def test_changed_corpus_file_is_refused(self):
        changed = self.p / 'changed'
        shutil.copytree(self.corpus, changed)
        for cached in changed.glob('passages-*.json'):
            cached.unlink()
        path = next(changed.glob('md/zh/F/*.md'))
        path.write_text(path.read_text(encoding='utf-8') + 'x', encoding='utf-8')
        with self.assertRaises(SystemExit):
            hg.all_passages(golden_draft.load_manifest(changed / 'manifest.csv'), changed)

    def test_write_page_holds_headings_and_no_passage_half_or_path(self):
        run('page-write', '--topics', self.p / 'topics.json', '--corpus', self.corpus, '--out', self.p / 'write.html')
        page = (self.p / 'write.html').read_text(encoding='utf-8')
        self.assertIn('木箱3', page)
        data = hg.write_page_data(self.topics)
        self.assertEqual(set(data['cards'][0]), {'id', 'block', 'title', 'quota', 'docs'})
        for word in ('登记期限', 'kettle keeper', '"half"', '"dev"', 'group_id', 'md/zh', '"passages"'):
            self.assertNotIn(word, page)

    def test_page_guard_finds_a_corpus_sentence(self):
        data = hg.write_page_data(copy.deepcopy(self.topics))
        sentence = '登记人应当在一号窗口提交蓝色木箱的清单。'
        self.assertEqual(hg.leaked_sentences(data, [sentence]), [])
        data['cards'][0]['docs'][0]['headings'].append('一、' + sentence)
        self.assertEqual(len(hg.leaked_sentences(data, ['前文。' + sentence])), 1)

    def test_private_output_only(self):
        with self.assertRaises(SystemExit):
            hg.write_private(self.tmp / 'open.json', '{}')

    def test_intake_reasons(self):
        card = self.topics['cards'][0]['id']
        texts = ['蓝色木箱应该由谁来登记？', '蓝色木箱应该由谁来登记?', 'Who registers the box?', '旧题里问过的红色门牌由谁来更换？', '请问联系人 a@example.com 负责哪个木箱？']
        rows = [{'card': card, 'slot': i + 1, 'question': text} for i, text in enumerate(texts)]
        with self.assertRaises(SystemExit) as stop:
            self.intake(rows, name='intake2.json')
        self.assertEqual(stop.exception.code, 3)
        self.intake(rows, '--final', name='intake2.json')
        result = hg.read_json(self.p / 'intake2.json')
        self.assertEqual([one['question'] for one in result['questions']], texts[:1])
        self.assertEqual([one['reason'] for one in result['dropped']], ['duplicate', 'language', 'duplicate', 'pii'])

    def test_export_of_another_page_is_refused(self):
        (self.p / 'other.json').write_text(json.dumps({'schema_version': 1, 'topics_sha256': 'x', 'questions': []}))
        with self.assertRaises(SystemExit):
            run('intake', '--questions', self.p / 'other.json', '--topics', self.p / 'topics.json', '--golden-v1', self.p / 'v1.jsonl', '--out', self.p / 'i.json')

    def test_pool_is_seeded_capped_and_hides_italian(self):
        first, _ = self.make_pool()
        second, _ = self.make_pool()
        self.assertEqual(first, second)
        self.assertTrue(all(len(line['candidates']) <= 12 for line in first))
        self.assertFalse(any(c['language'] == 'it' for line in first for c in line['candidates']))
        self.assertTrue(any([c['pid'] for c in line['candidates']] != line['legs']['local'][:len(line['candidates'])] for line in first))

    def test_site_leg_joins_and_counts_italian(self):
        self.intake(self.questions())
        manifest = golden_draft.load_manifest(self.corpus / 'manifest.csv')
        italian = next(row for row in manifest if row['language'] == 'it')
        english = next(row for row in manifest if row['language'] == 'en')
        key = hg.read_json(self.p / 'intake.json')['questions'][0]['key']
        (self.p / 'site.jsonl').write_text(hg.dump_lines([
            {'key': key, 'rank': 1, 'document': os.path.basename(italian['md_path']), 'text': 'La lampada rossa.'},
            {'key': key, 'rank': 2, 'document': os.path.basename(english['md_path']), 'text': 'Header not in the file. An inspector signs the kettle report within 701 days.'}]))
        pool, passages = self.make_pool('--site', self.p / 'site.jsonl')
        line = next(one for one in pool if one['key'] == key)
        self.assertEqual(line['it_top5'], 1)
        hit = next(c for c in line['candidates'] if c['language'] == 'en' and c['text'].startswith('Header'))
        self.assertEqual(passages[hit['pid']]['segments'][0], ['Header not in the file.', 0])

    def test_site_run_converts_into_the_pool(self):
        import rag_eval
        base = json.loads((Path(rag_eval.__file__).parents[2] / 'tests/fixtures/tokenizer_runs/run-a/traces.jsonl').read_text(encoding='utf-8').splitlines()[0])
        self.intake(self.questions())
        manifest = golden_draft.load_manifest(self.corpus / 'manifest.csv')
        english = next(os.path.basename(row['md_path']) for row in manifest if row['language'] == 'en')
        hit = {'chunk_id': 'c', 'document_id': 'd', 'document_name': english, 'similarity': 0.5, 'has_image': False}
        traces = [{**base, 'item_id': f"fzh-req-{one['key']}", 'query': one['question'], 'refused': True, 'kept': [], 'stage_status': {'search': 'ok'},
                   'candidates': [{**hit, 'rank': rank, 'content': f'The kettle note {rank} is signed.'} for rank in range(12, 0, -1)]}
                  for one in hg.read_json(self.p / 'intake.json')['questions']]

        def convert(lines):
            (self.p / 'traces.jsonl').write_text(hg.dump_lines(lines))
            return run('site-convert', '--traces', self.p / 'traces.jsonl', '--intake', self.p / 'intake.json', '--corpus', self.corpus, '--out', self.p / 'converted.jsonl')
        self.assertIn('1400 for 140 questions', convert(traces))
        pool, _ = self.make_pool('--site', self.p / 'converted.jsonl')
        self.assertTrue(all(len(line['legs']['site']) == 10 for line in pool))
        self.assertTrue(all(any(c['language'] == 'en' for c in line['candidates']) for line in pool))
        broken = [traces[1:], traces + traces[:1], [{**traces[0], 'stage_status': {'search': 'error'}}, *traces[1:]],
                  [{**traces[0], 'query': '别的问题'}, *traces[1:]],
                  [{**traces[0], 'candidates': [{**traces[0]['candidates'][0], 'document_name': 'other.md'}]}, *traces[1:]]]
        for lines in broken:
            with self.assertRaises(SystemExit):
                convert(lines)

    def test_segments_join_and_keep_abbreviations(self):
        for text in ('第一句。第二句；\n\n第三句', 'The U.S. unit of Box Inc. sold 3.5 boxes. It closed.\n- next', '  前空。 '):
            parts = hg.segments_of(text)
            self.assertEqual(''.join(part[0] for part in parts), text)
        self.assertEqual([p[0] for p in hg.segments_of('The U.S. unit of Box Inc. sold 3.5 boxes. It closed.') if p[1]], ['The U.S. unit of Box Inc. sold 3.5 boxes.', 'It closed.'])

    def test_site_requests_send_nothing_and_validate(self):
        self.intake(self.questions())
        said = run('site-requests', '--intake', self.p / 'intake.json', '--out', self.p / 'requests.jsonl')
        self.assertIn('Nothing was sent', said)
        self.assertEqual(len(load_golden(self.p / 'requests.jsonl')), 140)

    def test_freeze_real_ready(self):
        pool, passages = self.make_pool()
        said, items, dropped = self.freeze(self.decide(pool, passages))
        self.assertIn('H2 real-ready: PASS', said)
        self.assertIn('H2 cell zh->en: read', said)
        self.assertEqual((len(items), dropped), (140, []))
        for one in items:
            self.assertEqual(assign_split(one.id), one.split)
            self.assertRegex(one.id, r'^fh1-(hq-zhzh|hx-zhen|hn-zh)-h-\d{4}-[0-9a-f]+$')
            self.assertEqual((one.provenance, one.review_status), ('human', 'approved'))
            self.assertFalse(any('model' in tag for tag in one.tags))
            for span in one.gold_evidence:
                path = next(self.corpus.glob(f'md/*/F/{span.document}'))
                self.assertIn(span.quote, path.read_text(encoding='utf-8'))
        record = (self.tmp / 'record.md').read_text(encoding='utf-8')
        self.assertIn(hg.LIMIT_LINE, record)
        self.assertIn(hg.ENGLISH_LIMIT, record)
        self.assertFalse(any(one.question in record or (one.expected_answer or '三月交。') in record for one in items))

    def test_freeze_drop_reasons_and_floor_line(self):
        pool, passages = self.make_pool()
        decisions = self.decide(pool, passages)
        by = {one['key']: one for one in decisions}
        zh = [line['key'] for line in hg.pool_order(pool) if line['section'] == 'zh' and line['half'] == 'dev']
        dev, test, train = (self.mark(passages, 'zh', split, 0) for split in ('dev', 'test', 'train'))
        by[zh[0]]['evidence'] = [train]
        by[zh[1]]['evidence'] = [dev, test]
        by[zh[2]]['evidence'] = [dev, self.mark(passages, 'en', 'dev', 0)]
        by[zh[3]]['evidence'] = [{**dev, 'segment': 9999}]
        by[zh[4]].update(choice='skip')
        by[zh[5]]['answer'] = '写信给 a@example.com。'
        by[zh[6]].update(choice='no_answer')
        next(line for line in pool if line['key'] == zh[6])['it_top5'] = 1
        built = next(line for line in pool if line['section'] == 'k1')
        built['it_top5'] = 2
        (self.p / 'pool.jsonl').write_text(hg.dump_lines(pool))
        decisions = [one for one in decisions if one['key'] != zh[7]]
        with self.assertRaises(SystemExit) as stop:
            self.freeze(decisions)
        self.assertEqual(stop.exception.code, 3)
        _, items, dropped = self.freeze(decisions, '--final')
        reasons = {one['key']: one['reason'] for one in dropped}
        self.assertEqual([reasons[key] for key in zh[:8]], ['train_evidence', 'mixed_half', 'contract', 'quote', 'skipped', 'pii', 'it_unread', 'undecided'])
        self.assertEqual(sum('it_unread' in one.tags for one in items), 1)
        some = [one for one in items if one.split == 'test'] + [one for one in items if one.split == 'dev' and not one.answerable]
        self.assertTrue(hg.h2_lines(some)[0][0].startswith('H2: FAIL'))
        dev_items = [one for one in items if one.split == 'dev' and one.answerable]
        self.assertEqual(hg.h2_lines(some + dev_items[:80])[0][0], 'H2 floor-ready: PASS')

    def test_a_question_the_owner_did_not_write_is_dropped(self):
        pool, passages = self.make_pool()
        pool[0]['question'] = '别人改过的问题是什么意思呢？'
        (self.p / 'pool.jsonl').write_text(hg.dump_lines(pool))
        _, _, dropped = self.freeze(self.decide(pool, passages))
        self.assertEqual([one['reason'] for one in dropped], ['not_owner_text'])

    def test_confirm_page_shows_no_leg_rank_half_or_kind(self):
        self.make_pool()
        run('page-confirm', '--pool', self.p / 'pool.jsonl', '--corpus', self.corpus, '--out', self.p / 'confirm.html')
        block = (self.p / 'confirm.html').read_text(encoding='utf-8').split('id="data">')[1].split('</script>')[0]
        data = json.loads(block)
        self.assertEqual({frozenset(one) for one in data['items']}, {frozenset({'key', 'q', 'c'})})
        self.assertEqual({frozenset(one) for one in data['passages'].values()}, {frozenset({'d', 'h', 'l', 's'})})
        self.assertEqual({one['l'] for one in data['passages'].values()}, {'zh', 'en'})


class Headings(unittest.TestCase):
    def test_captions_sentences_and_long_lines_are_left_out(self):
        text = '\n\n'.join(['# 1. Aims', '# 2. Boxes', '# 3. Kettles', '# 4. Lamps', '# 5. Doors', '# Boxes fell to 80 percent', '# Figure 1. Boxes fell'])
        self.assertEqual(hg.headings_of(text, 'en', 'authority_report'), ['1. Aims', '2. Boxes', '3. Kettles', '4. Lamps', '5. Doors'])
        self.assertEqual(hg.headings_of('第一章 总则\n第二条 木箱应当登记。\n一、木箱应当在三月登记。\n二、登记', 'zh', 'legislation'), ['第一章 总则', '二、登记'])
        self.assertEqual(hg.headings_of('| Item 1. | Business | 4 |\nITEM 1. BUSINESS\nItem 1A. Risk Factors', 'en', 'annual_report'), ['Item 1. Business', 'Item 1A. Risk Factors'])
        self.assertEqual(hg.headings_of('Article 1\n\nScope\n\nArticle 2\n\n1. The box shall', 'en', 'legislation'), ['Article 1: Scope'])


BROWSER = r"""
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [write, confirm] = process.argv.slice(2);
  const browser = await chromium.launch();
  const context = await browser.newContext({ acceptDownloads: true });
  const requests = [], errors = [];
  const open = async (file) => {
    const page = await context.newPage();
    page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('blob:')) requests.push(r.url()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto('file://' + file);
    return page;
  };
  const save = async (page) => { const [d] = await Promise.all([page.waitForEvent('download'), page.click('#export')]); return { name: d.suggestedFilename(), data: JSON.parse(fs.readFileSync(await d.path(), 'utf8')) }; };
  const out = {};
  let page = await open(write);
  await page.locator('textarea[id^=c]').first().fill('<b>木箱</b>什么时候登记？');
  out.status = await page.textContent('#status');
  await page.reload();
  out.kept = await page.locator('textarea[id^=c]').first().inputValue();
  out.questions = await save(page);
  page = await open(confirm);
  await page.locator('#candidates .s').first().click();
  out.filled = await page.inputValue('#answer');
  await page.click('[data-choice=evidence]');
  out.second = await page.textContent('#status');
  await page.fill('#search', 'kettle inspector');
  await page.click('#search-form button');
  out.found = await page.locator('#results article').count();
  await page.locator('#results .s').first().click();
  out.english = await page.inputValue('#answer');
  await page.click('[data-choice=evidence]');
  out.refused = await page.textContent('#note');
  await page.fill('#answer', '七天内签字。');
  await page.click('[data-choice=evidence]');
  await page.click('[data-choice=no_answer]');
  await page.click('[data-choice=skip]');
  await page.reload();
  out.decisions = await save(page);
  const other = await (await browser.newContext({ acceptDownloads: true })).newPage();
  await other.goto('file://' + confirm);
  await other.setInputFiles('#load', { name: 'd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(out.decisions.data)) });
  await other.waitForFunction(() => document.getElementById('load-note').textContent !== '');
  out.loaded = (await save(other)).data;
  const shell = write + '.frame.html';
  for (const allow of ['allow-scripts', 'allow-scripts allow-same-origin']) {
    fs.writeFileSync(shell, '<iframe sandbox="' + allow + '" style="width:900px;height:900px" src="file://' + write + '"></iframe>');
    const framed = await (await browser.newContext()).newPage();
    await framed.goto('file://' + shell);
    const inner = framed.frameLocator('iframe');
    await inner.locator('textarea[id^=c]').first().fill('框架里的木箱什么时候登记？');
    await inner.locator('#copy').click();
    await inner.locator('#export-note', { hasText: '复制' }).waitFor();
    (out.framed = out.framed || []).push([await inner.locator('#export-text').inputValue(), await inner.locator('#nostore').isVisible()]);
  }
  out.requests = requests; out.errors = errors;
  await browser.close();
  console.log(JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(1); });
"""
HAS_BROWSER = shutil.which('node') and subprocess.run(['node', '-e', "require('playwright')"], capture_output=True).returncode == 0


@unittest.skipUnless(HAS_BROWSER, 'needs node with playwright')
class Browser(Base):
    def test_browser_round_trip(self):
        self.make_pool()
        run('page-write', '--topics', self.p / 'topics.json', '--corpus', self.corpus, '--out', self.p / 'write.html')
        run('page-confirm', '--pool', self.p / 'pool.jsonl', '--corpus', self.corpus, '--out', self.p / 'confirm.html')
        script = self.tmp / 'browser.cjs'
        script.write_text(BROWSER)
        done = subprocess.run(['node', str(script), str(self.p / 'write.html'), str(self.p / 'confirm.html')], capture_output=True, text=True, timeout=100)
        self.assertEqual(done.returncode, 0, done.stderr)
        out = json.loads(done.stdout)
        self.assertEqual((out['requests'], out['errors']), ([], []))
        self.assertIn('还需 139 个', out['status'])
        self.assertEqual(out['kept'], '<b>木箱</b>什么时候登记？')
        self.assertEqual(out['questions']['name'], f"questions-{hg.sha_json(self.topics)[:8]}.json")
        self.assertEqual(out['questions']['data']['questions'][0]['question'], out['kept'])
        self.assertEqual([len(json.loads(text)['questions']) for text, _ in out['framed']], [1, 1])
        self.assertTrue(out['framed'][0][1])  # a frame without storage says that progress is not kept
        self.assertTrue(out['filled'])
        self.assertIn('第 2 题', out['second'])
        self.assertGreater(out['found'], 0)
        self.assertEqual(out['english'], '')
        self.assertIn('中文', out['refused'])
        self.assertEqual([one['choice'] for one in out['decisions']['data']['decisions']], ['evidence', 'evidence', 'no_answer', 'skip'])
        self.assertEqual(out['loaded'], out['decisions']['data'])


if __name__ == '__main__':
    unittest.main()
