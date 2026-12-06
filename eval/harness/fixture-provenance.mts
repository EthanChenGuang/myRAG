/** The provenance of the fixture golden items. */
export const FIXTURE_PROVENANCE = 'synthetic_fixture';

/**
 * Only fixture items reach an isolated fixture tenant (Phase 6.2 tenants, table_split tenants, the templated collection): provenance
 * synthetic_fixture, or none. A live golden set may use the same category names or tags for its own items; those stay with every
 * other item.
 */
export function isFixtureItem(item: { provenance?: string | null }): boolean {
  return item.provenance === undefined || item.provenance === null || item.provenance === FIXTURE_PROVENANCE;
}
