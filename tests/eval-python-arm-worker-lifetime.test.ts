import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { REPO_ROOT } from './helpers/eval-python-arm-shared';

// WR-02: the worker is a long-lived server in its own process group; a harness that exits, is signalled or is killed must not leave it
// (or its uv parent) running.
describe('the Python worker does not outlive its harness (WR-02)', () => {
  const PARENT_SCRIPT = path.join(REPO_ROOT, 'tests/helpers/python-worker-parent.mts');
  const START_DEADLINE_MS = 60_000;
  const GONE_DEADLINE_MS = 15_000;

  /** The pids of every process serving eval_app on this port (the uv launcher and its python child). */
  function workerPids(port: string): number[] {
    const out = execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' });
    return out
      .split('\n')
      .filter((line) => line.includes('rag_sidecar.retrieval.eval_app') && new RegExp(`--port ${port}(\\s|$)`).test(line))
      .map((line) => Number.parseInt(line.trim(), 10))
      .filter((pid) => Number.isInteger(pid) && pid > 0);
  }

  function firstLine(child: ChildProcess): Promise<string> {
    return new Promise((resolve, reject) => {
      let buffer = '';
      let stderr = '';
      const timer = setTimeout(() => reject(new Error(`no worker URL within ${START_DEADLINE_MS} ms: ${stderr}`)), START_DEADLINE_MS);
      child.stderr?.setEncoding('utf8');
      child.stderr?.on('data', (chunk: string) => {
        stderr = (stderr + chunk).slice(-2_000);
      });
      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data', (chunk: string) => {
        buffer += chunk;
        const newline = buffer.indexOf('\n');
        if (newline >= 0) {
          clearTimeout(timer);
          resolve(buffer.slice(0, newline).trim());
        }
      });
      child.once('exit', (code, signal) => {
        if (!buffer.includes('\n')) {
          clearTimeout(timer);
          reject(new Error(`harness exited (${code ?? signal}) before printing the worker URL: ${stderr}`));
        }
      });
    });
  }

  function exited(child: ChildProcess): Promise<void> {
    if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
    return new Promise((resolve) => child.once('exit', () => resolve()));
  }

  async function goneWithin(port: string, ms: number): Promise<number[]> {
    const deadline = Date.now() + ms;
    for (;;) {
      const pids = workerPids(port);
      if (pids.length === 0 || Date.now() > deadline) return pids;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  const leftovers: number[] = [];

  afterAll(() => {
    // A failing run must not leak the workers it proved were left behind.
    for (const pid of leftovers) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }
  });

  test.each([
    ['process.exit without close()', 'exit', null],
    ['SIGINT', 'hold', 'SIGINT'],
    ['SIGTERM', 'hold', 'SIGTERM'],
    ['SIGKILL', 'hold', 'SIGKILL'],
  ] as const)('a harness ended by %s leaves no worker process', async (_name, mode, signal) => {
    const harness = spawn(process.execPath, ['--import', 'tsx', PARENT_SCRIPT, mode], { cwd: REPO_ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
    try {
      const url = await firstLine(harness);
      const port = new URL(url).port;
      expect(workerPids(port).length).toBeGreaterThan(0);
      if (signal) harness.kill(signal);
      else harness.stdin?.write('exit\n');
      await exited(harness);
      const left = await goneWithin(port, GONE_DEADLINE_MS);
      leftovers.push(...left);
      expect(left).toEqual([]);
      await expect(fetch(`${url}/health`, { signal: AbortSignal.timeout(1_000) })).rejects.toThrow();
    } finally {
      if (harness.exitCode === null && harness.signalCode === null) harness.kill('SIGKILL');
    }
  });
});
