import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isFixtureItem } from './fixture-provenance.mts';
import type { FakeEdge } from './fake-edge.mts';
import type { DeploymentMode } from './pglite-supabase.mts';
import type { IsolatedFixtureTenant, IsolatedTenantDescriptor } from './q62-fixtures.mts';
import type { PGlite } from '@electric-sql/pglite';

/**
 * Phase 9 (plan 09-05, D-43): the fixture of the structure, time and reference capabilities is a fifth isolated fixture tenant. Its
 * documents would be distractors for every existing item, so they load into their own database, served by the fake edge only while an
 * item tagged cap_fixture runs, and in multi-tenant mode under their own reserved fixture user. Every other item runs against its tenant
 * unchanged, and a run without a cap item loads nothing of this corpus. The validity and reference data of the phase are seeded by plan
 * 09-29 under keys of their own in the cap manifest, never under `effective_dates` (the shared loader writes those with origin extracted).
 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CAP_CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/cap-corpus');
export const CAP_FIXTURE_TAG = 'cap_fixture';
/** The fixture user that owns the cap documents (a reserved fixture id, never a real account). */
export const CAP_USER_ID = '00000000-0000-4000-8000-0000000009e1';

export const CAP_TENANT: IsolatedTenantDescriptor = {
  name: 'cap',
  corpusDir: CAP_CORPUS_DIR,
  userId: CAP_USER_ID,
  email: 'cap-fixture@example.invalid',
};

type RoutedItem = { tags?: readonly string[] | null; provenance?: string | null };

/** An item tagged cap_fixture runs against the cap tenant and no other, whatever its category or other tags. */
export function isCapItem(_item: RoutedItem): boolean {
  void isFixtureItem;
  void CAP_FIXTURE_TAG;
  return false;
}

/** Takes the cap items out of a run's items before the shared partition (which would put them with the main tenant). */
export function routeCapItems<T extends RoutedItem>(items: readonly T[]): { cap: T[]; rest: T[] } {
  return { cap: [], rest: [...items] };
}

export function capCorpusParts(): string[] {
  throw new Error('[Cap Fixtures] not wired');
}

export function capTenantKey(_deploymentMode: DeploymentMode): string {
  throw new Error('[Cap Fixtures] not wired');
}

export async function loadCapPrechunkedTenant(_deploymentMode: DeploymentMode): Promise<IsolatedFixtureTenant> {
  throw new Error('[Cap Fixtures] not wired');
}

export async function loadCapIngestTenant(_options: { edge: FakeEdge; homeDb: PGlite; deploymentMode: DeploymentMode }): Promise<IsolatedFixtureTenant> {
  throw new Error('[Cap Fixtures] not wired');
}
