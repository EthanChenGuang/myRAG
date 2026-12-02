import { useOrganizationStore } from '@/lib/stores/organization-store';

/**
 * Binds the organization store to the signed-in user and, in multi-tenant mode,
 * fetches that user's organizations. Called on the initial session check and on
 * every auth state change, so a session that arrives after mount (OAuth redirect)
 * still loads the list.
 */
export function syncOrganizationsWithAuth(
  userId: string | null,
  options: { multiTenant: boolean },
): Promise<void> | undefined {
  const store = useOrganizationStore.getState();
  store.bindUser(userId);
  if (!userId || !options.multiTenant) return undefined;
  return store.fetchOrganizations();
}
