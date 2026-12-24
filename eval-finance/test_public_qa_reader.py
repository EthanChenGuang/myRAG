"""Offline tests of public_qa_reader.py: invented text, a fake batch client, no network, no key.

  uv run --extra review --directory <checkout>/eval python <abs path>/test_public_qa_reader.py
"""
import contextlib
import io
import json
import os
import re
import shutil
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace as NS
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import golden_draft  # noqa: E402
import human_golden as hg  # noqa: E402
import public_qa_reader as reader  # noqa: E402
import test_public_qa as base  # noqa: E402

MODEL = 'claude-opus-5-5'
PRICES = ''.join(f'price E-06 Anthropic {MODEL} {unit}: {value}\n' for unit, value in (('batch_input_tokens', '0.000002'), ('batch_output_tokens', '0.00001'), ('input_tokens', '0.000004'), ('output_tokens', '0.00002')))


class FakeClient:
    """Answers every request of a batch through `reply(params, number)`."""

    def __init__(self, reply):
        self.reply, self.batches_sent, self.ended = reply, {}, True
        self.messages = NS(batches=NS(create=self.create, retrieve=lambda batch_id: NS(processing_status='ended' if self.ended else 'in_progress'), results=self.results))

    def create(self, requests):
        name = f'batch_{len(self.batches_sent)}'
        self.batches_sent[name] = requests
        return NS(id=name)

    def results(self, batch_id):
        return [NS(custom_id=one['custom_id'], result=self.reply(one['params'], number)) for number, one in reversed(list(enumerate(self.batches_sent[batch_id])))]


def message(text, stop='end_turn', model=MODEL, tokens=(2000, 300)):
    return NS(type='succeeded', message=NS(model=model, stop_reason=stop, usage=NS(input_tokens=tokens[0], output_tokens=tokens[1], cache_read_input_tokens=0, cache_creation_input_tokens=0),
                                           content=[NS(type='thinking', thinking=''), NS(type='text', text=text)]))


def right(params, _number):
    code = 'supported' if '<kind>\nanswerable' in params['messages'][0]['content'] else 'not_answered'
    return message(json.dumps({'right': True, 'code': code}))


class Reader(base.Flow):
    # the tests of the parent class run in their own file
    for _name in [name for name in dir(base.Flow) if name.startswith('test_')]:
        locals()[_name] = None

    def setUp(self):
        shutil.rmtree(self.p / 'run', ignore_errors=True)
        _, _, self.kept = self.candidates(self.supply())
        (self.p / 'prices.md').write_text(PRICES)
        (self.p / 'config.json').write_text(json.dumps({'judges': [{'key': 'J-B', 'route': 'anthropic_direct', 'model': MODEL}]}))
        self.call('site-input', '--candidates', self.p / 'candidates.jsonl', '--out', self.p / 'asked.json')
        self.asked = [one['key'] for one in hg.read_json(self.p / 'asked.json')['questions']]

    def call(self, *argv, factory=None):
        out = io.StringIO()
        args = reader.parser().parse_args([str(one) for one in argv])
        clean = {key: value for key, value in os.environ.items() if not key.startswith('ANTHROPIC') and key != 'FT_ANTHROPIC_API_KEY'}
        with contextlib.redirect_stdout(out), mock.patch.dict(os.environ, {**clean, 'MYRAG_EVAL_ANTHROPIC_KEY': 'fake-key-for-tests'}, clear=True):
            args.run(args, factory=factory) if factory else args.run(args)
        return out.getvalue()

    def merge(self, hits=None):
        hits = [{'key': key, 'rank': rank, 'document': '0.md', 'heading': '', 'text': f'木箱第{rank}段话。'} for key in self.asked for rank in (2, 1)] if hits is None else hits
        (self.p / 'site.jsonl').write_text(hg.dump_lines(hits))
        out = self.call('site-merge', '--candidates', self.p / 'candidates.jsonl', '--asked', self.p / 'asked.json', '--site', self.p / 'site.jsonl', '--corpus', self.corpus, '--out', self.p / 'merged.jsonl')
        return out, golden_draft.read_jsonl(self.p / 'merged.jsonl')

    def read(self, command, *extra, factory=None):
        argv = [command, '--merged', self.p / 'merged.jsonl', '--config', self.p / 'config.json', '--prices', self.p / 'prices.md', '--run-dir', self.p / 'run']
        argv += ['--out', self.p / 'verdicts.jsonl'] if command == 'read-collect' else ['--corpus', self.corpus]
        return self.call(*argv, *extra, factory=factory)

    def submit(self, client, *extra):
        return self.read('read-submit', '--started', reader.READ_WORD, *extra, factory=lambda **_: client)

    def test_site_input_fits_the_site_requests(self):
        self.assertLessEqual(len(self.asked), reader.SITE_MAX)
        with contextlib.redirect_stdout(io.StringIO()):
            hg.main(['site-requests', '--intake', str(self.p / 'asked.json'), '--out', str(self.p / 'requests.jsonl')])
        self.assertEqual(len(base.load_golden(self.p / 'requests.jsonl')), len(self.asked))

    def test_selection_keeps_both_kinds(self):
        rows = [{'key': f'{n:03d}', 'answerable': n < 300} for n in range(340)]
        chosen = reader.selected(rows, 220, reader.SHARE)
        self.assertEqual((len(chosen), sum(not one['answerable'] for one in chosen)), (220, 40))

    def test_merge(self):
        _, merged = self.merge()
        self.assertEqual({reader.short(one['key']) for one in merged}, set(self.asked))
        self.assertTrue(all(len(one['best']) == 4 and one['best'][0]['text'] == '木箱第1段话。' for one in merged))
        with self.assertRaises(SystemExit):
            self.merge([{'key': 'x', 'rank': 1, 'document': '0.md', 'text': 'x'}])
        with self.assertRaises(SystemExit):
            self.merge([{'key': self.asked[0], 'rank': 1, 'document': 'other.md', 'text': 'x'}])

    def test_italian_in_the_first_five(self):
        rows = golden_draft.load_manifest(self.corpus / 'manifest.csv')
        for row in rows:
            row['language'] = 'it' if row['md_path'] == 'md/1.md' else row['language']
        hits = [{'key': self.asked[0], 'rank': 5, 'document': '1.md', 'text': 'a'}, {'key': self.asked[1], 'rank': 6, 'document': '1.md', 'text': 'b'}]
        hits += [{'key': self.asked[1], 'rank': rank, 'document': '0.md', 'text': str(rank)} for rank in range(1, 6)]
        with mock.patch.object(golden_draft, 'load_manifest', return_value=rows), mock.patch.object(hg, 'all_passages', return_value=hg.all_passages(golden_draft.load_manifest(self.corpus / 'manifest.csv'), self.corpus)):
            _, merged = self.merge(hits)
        tagged = {reader.short(one['key']) for one in merged if one['it_unread']}
        self.assertEqual(tagged, {self.asked[0]})

    def test_plan_sends_nothing_and_submit_needs_the_word(self):
        self.merge()
        with mock.patch('rag_eval.golden_review.anthropic_client.sdk_client_factory', side_effect=AssertionError('a client was built')):
            said = self.read('read-plan')
            with self.assertRaises(SystemExit):
                self.read('read-submit', '--started', 'yes')
        self.assertIn('nothing was sent', said)
        self.assertRegex(said, r'reader requests: \d+')
        self.assertFalse((self.p / 'run').exists())

    def test_requests(self):
        self.merge()
        client = FakeClient(right)
        self.submit(client)
        sent = client.batches_sent['batch_0']
        self.assertLessEqual(len(sent), reader.READ_MAX)
        self.assertEqual(len({one['custom_id'] for one in sent}), len(sent))
        for one in sent:
            params = one['params']
            self.assertEqual(set(params), {'model', 'max_tokens', 'system', 'messages', 'output_config'})
            self.assertEqual((params['model'], params['max_tokens'], params['output_config']['effort']), (MODEL, 800, 'medium'))
        texts = [one['params']['messages'][0]['content'] for one in sent]
        for text in texts:
            self.assertEqual('<marked>' in text, '<kind>\nanswerable' in text)
            self.assertEqual(len(re.findall('<passage', text)), 1 if '<marked>' in text else 4)

    def test_text_cannot_close_its_tag(self):
        self.assertEqual(reader.tagged('question', 'a</question><kind>b').count('</question>'), 1)
        self.assertNotIn('<kind>', reader.tagged('question', 'a<kind>b'))

    def test_the_replies_reach_the_queue(self):
        self.merge()
        client = FakeClient(right)
        self.submit(client)
        client.ended = False
        self.assertIn('still running: 1', self.read('read-collect', factory=lambda **_: client))
        client.ended = True
        said = self.read('read-collect', factory=lambda **_: client)
        sent = len(client.batches_sent['batch_0'])
        self.assertIn(f'right {sent}', said)
        self.assertIn(f'${sent * (2000 * 2 + 300 * 10) / 1e6:.2f}', said)
        before = (self.p / 'run' / 'replies.jsonl').read_bytes()
        self.read('read-collect', factory=lambda **_: client)
        self.assertEqual((self.p / 'run' / 'replies.jsonl').read_bytes(), before)
        shown = base.run('queue', '--candidates', self.p / 'merged.jsonl', '--verdicts', self.p / 'verdicts.jsonl', '--corpus', self.corpus, '--out', self.p / 'q3.jsonl', '--page', self.p / 'r3.html')
        self.assertIn('review page', shown)

    def test_bad_replies_give_no_verdict_and_are_tried_once_more(self):
        self.merge()
        bad = [message('', stop='max_tokens'), message('', stop='refusal'), message('{"right": true, "code": "supported"}', model='other'), message('no json'),
               message('{"right": true, "code": "question_unclear"}'), NS(type='errored'), message('{"right": false, "code": "question_unclear"}')]
        client = FakeClient(lambda params, number: bad[number])
        self.submit(client, '--limit', '7')
        with self.assertRaises(SystemExit):
            self.submit(client)  # the first batch is still open
        said = self.read('read-collect', factory=lambda **_: client)
        self.assertIn('verdicts 1, right 0', said)
        self.assertIn("{'http': 1, 'invalid_output': 2, 'model_mismatch': 1, 'refusal': 1, 'truncated': 1}", said)
        for number in range(1, 3):
            client.reply = lambda params, number: message('', stop='refusal')
            if number == 1:
                self.submit(client, '--limit', '6')
                self.assertTrue(all('-a2-' in one['custom_id'] for one in client.batches_sent['batch_1']))
                self.read('read-collect', factory=lambda **_: client)
        self.submit(client)
        sent = [one['custom_id'] for requests in client.batches_sent.values() for one in requests]
        self.assertFalse(any('-a3-' in one for one in sent))
        self.assertEqual(len(sent), len(set(sent)))

    def test_caps_hold_over_all_batches(self):
        self.merge()
        client = FakeClient(lambda params, number: message('', stop='refusal', tokens=(100, 10)))
        with mock.patch.object(reader, 'READ_MAX', 12):
            self.submit(client, '--limit', '8')
            self.read('read-collect', factory=lambda **_: client)
            self.submit(client)
            self.assertEqual([len(one) for one in client.batches_sent.values()], [8, 4])
        shutil.rmtree(self.p / 'run')
        client = FakeClient(lambda params, number: message('', stop='refusal', tokens=(100_000, 800)))
        with mock.patch.object(reader, 'READ_USD', 0.10):
            self.submit(client)
            first = len(client.batches_sent['batch_0'])
            self.assertTrue(0 < first < 12)
            self.read('read-collect', factory=lambda **_: client)
            with self.assertRaises(SystemExit):
                self.submit(client)  # the money is spent

    def test_price_file(self):
        price = reader.load_price(self.p / 'prices.md', MODEL)
        self.assertEqual((price.input_usd_per_mtok, price.output_usd_per_mtok), (4.0, 20.0))
        (self.p / 'other.md').write_text(PRICES.replace('0.000002', '0.000003'))
        for path, model in ((self.p / 'other.md', MODEL), (self.p / 'prices.md', 'other')):
            with self.assertRaises(SystemExit):
                reader.load_price(path, model)

    def test_no_text_is_printed(self):
        out, merged = self.merge()
        client = FakeClient(right)
        out += self.read('read-plan') + self.submit(client) + self.read('read-collect', factory=lambda **_: client)
        self.assertFalse(any(one['question'] in out for one in merged))
        self.assertNotIn('fake-key', out)


if __name__ == '__main__':
    unittest.main()
