import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isFixtureItem } from './fixture-provenance.mts';
import type { FakeEdge } from './fake-edge.mts';
import type { DeploymentMode } from './pglite-supabase.mts';
import {
  closeIsolatedTenant,
  isolatedCorpusParts,
  isolatedTenantKey,
  loadIsolatedIngestTenant,
  loadIsolatedPrechunkedTenant,
  type IsolatedFixtureTenant,
  type IsolatedTenantDescriptor,
} from './q62-fixtures.mts';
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
export function isCapItem(item: RoutedItem): boolean {
  return isFixtureItem(item) && (item.tags ?? []).includes(CAP_FIXTURE_TAG);
}

/** Takes the cap items out of a run's items before the shared partition (which would put them with the main tenant). */
export function routeCapItems<T extends RoutedItem>(items: readonly T[]): { cap: T[]; rest: T[] } {
  return { cap: items.filter((item) => isCapItem(item)), rest: items.filter((item) => !isCapItem(item)) };
}

/** What the corpus hash of a run adds when the cap tenant is loaded. */
export function capCorpusParts(): string[] {
  return isolatedCorpusParts(CAP_TENANT);
}

export function capTenantKey(deploymentMode: DeploymentMode): string {
  return isolatedTenantKey(CAP_TENANT, deploymentMode);
}

/** Plan 09-29 (D-43, D-19): what a run seeds into the cap tenant, read from the run configuration's env exactly as it sets the switches. */
export interface CapSeedingPlan {
  /** RAG_REFERENCE_KEYS=true: the document-key attribute, the rule set, the aliases, the terminology rows and the keys. */
  reference: boolean;
  /** RAG_IMPORT_VALIDITY=true: the manifest's validity with origin import. */
  validity: boolean;
}

export function capSeedingPlan(_env: Readonly<Record<string, string | undefined>> | null | undefined): CapSeedingPlan {
  return { reference: false, validity: false };
}

type FilteredItem = { retrieval_filters?: Record<string, unknown> | null };

export function stripAsOfFilters<T extends FilteredItem>(
  items: readonly T[],
  _env: Readonly<Record<string, string | undefined>> | null | undefined,
): { items: T[]; stripped: number } {
  return { items: [...items], stripped: 0 };
}

/** Prechunked mode: the cap documents as pre-cut ready rows in a database of their own, through the shared isolated-tenant loader. */
export async function loadCapPrechunkedTenant(deploymentMode: DeploymentMode): Promise<IsolatedFixtureTenant> {
  const fixtures = await import('./pglite-supabase.mts');
  return loadIsolatedPrechunkedTenant(CAP_TENANT, {
    deploymentMode,
    createDatabase: () => fixtures.createEmptyFixtureDatabase({ deploymentMode }),
    prechunkedWriter: fixtures.prechunkedWriter,
    latestLineageVersions: fixtures.latestLineageVersions,
    supersedeFixtureLineages: fixtures.supersedeFixtureLineages,
    runFixtureRelex: fixtures.runFixtureRelex,
    seedTerminology: fixtures.seedTerminology,
  });
}

/**
 * Ingest mode: after the main build, the cap documents go through the unified ingest() of the running build on the session's edge, with
 * the build's fakes installed again around the load and removed afterwards; the shared loader points the edge back at the home
 * database. A LlamaParse attempt fails the load, as it fails the compare tenant's.
 */
export async function loadCapIngestTenant(options: { edge: FakeEdge; homeDb: PGlite; deploymentMode: DeploymentMode }): Promise<IsolatedFixtureTenant> {
  const { edge, homeDb, deploymentMode } = options;
  const fixtures = await import('./pglite-supabase.mts');
  const { installDeterministicDocumentIds } = await import('./ingest-mode.mts');
  const { fixtureAdminClient, installIngestFakes, INGEST_MODE_FEATURE_ENV } = await import('./ingest-fakes.mts');
  const { ingest } = await import('@/lib/rag/ingest');
  const { buildSourceKey } = await import('@/lib/rag/ingest/identity');
  const { mintScope, scopeKey } = await import('@/lib/rag/tenant/scope');
  const fakes = await installIngestFakes({ db: fixtureAdminClient(edge.url), env: INGEST_MODE_FEATURE_ENV });
  try {
    const tenant = await loadIsolatedIngestTenant(CAP_TENANT, {
      edge,
      homeDb,
      deploymentMode,
      createDatabase: async () => {
        const created = await fixtures.createEmptyFixtureDatabase({ deploymentMode });
        try {
          await installDeterministicDocumentIds(created.db);
        } catch (error) {
          await created.db.close().catch(() => undefined);
          throw error;
        }
        return created;
      },
      ingest,
      buildSourceKey,
      mintScope,
      scopeKey,
      seedTerminology: fixtures.seedTerminology,
    });
    if (fakes.llamaParseAttempts() !== 0) {
      await closeIsolatedTenant(tenant);
      throw new Error('[Cap Fixtures] the cap tenant reached LlamaParse');
    }
    return tenant;
  } finally {
    edge.useDatabase(homeDb);
    await fakes.uninstall();
  }
}
