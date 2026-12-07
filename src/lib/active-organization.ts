import { isMultiTenant } from '@/lib/deployment-mode';
import { useOrganizationStore } from '@/lib/stores/organization-store';

export function getActiveOrganizationId(): string | undefined {
  const { currentOrganization, isPersonalMode } = useOrganizationStore.getState();
  return !isPersonalMode && currentOrganization?.id ? currentOrganization.id : undefined;
}

// Workspace of the sidebar lists (chats, folders) selected now: an organization id, null for the personal workspace,
// undefined in single-tenant mode (no workspaces; the routes read the personal list).
export function getListWorkspace(): string | null | undefined {
  if (!isMultiTenant()) return undefined;
  return getActiveOrganizationId() ?? null;
}

export function isSameListWorkspace(a: string | null | undefined, b: string | null | undefined): boolean {
  return (a ?? null) === (b ?? null);
}
