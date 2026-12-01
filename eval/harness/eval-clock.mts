import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const EVAL_CLOCK_PATH = path.join(REPO_ROOT, 'eval/config/eval-clock.json');

/** The committed "now" of fixture runs (eval/config/eval-clock.json): the instant the fixture baselines were recorded. */
export function loadFixtureEvalNow(file: string = EVAL_CLOCK_PATH): string {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as { fixture_now?: unknown };
  if (typeof raw.fixture_now !== 'string' || raw.fixture_now === '') {
    throw new Error(`[Eval Harness] ${path.relative(REPO_ROOT, file)} must name fixture_now as an ISO 8601 UTC instant`);
  }
  return raw.fixture_now;
}

/** --eval-now: an ISO 8601 UTC instant, or "off" for the wall clock; absent reads the committed fixture clock. */
export function resolveEvalNow(flag: string | undefined): string | null {
  if (flag === undefined) return loadFixtureEvalNow();
  return flag === 'off' ? null : flag;
}
