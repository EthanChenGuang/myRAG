import { startPythonRetrievalWorker } from '../../eval/harness/python-retrieval.mts';

// WR-02: a stand-in harness process for tests/eval-python-arm.test.ts. It starts the Python retrieval worker, prints the worker URL on
// one line, then either exits without closing the worker once the test writes a line to its stdin ("exit") or waits until the test
// ends it with a signal ("hold"). No request reaches the edge URL: the worker builds its RPC client on the first verified retrieve call.

const mode = process.argv[2];
if (mode !== 'exit' && mode !== 'hold') throw new Error('usage: python-worker-parent.mts exit|hold');

const worker = await startPythonRetrievalWorker({ edgeUrl: 'http://127.0.0.1:9', serviceKey: 'placeholder-service-key' });
process.stdout.write(`${worker.url}\n`);

if (mode === 'exit') {
  process.stdin.once('data', () => process.exit(1));
} else {
  setInterval(() => undefined, 60_000);
}
