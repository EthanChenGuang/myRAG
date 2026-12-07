export interface SidebarLoadInput {
  msSinceLastFetch: number;
  chatCount: number;
}

export interface SidebarLoadPlan {
  fetch: boolean;
  endInitialLoad: boolean;
}

export const SIDEBAR_REFETCH_AFTER_MS = 30000;

/**
 * On open, the sidebar fetches when the list is empty or stale. When it skips because another path (the chat-created
 * event's debounced fetch) loaded the list moments ago, the list is already there: the loading skeleton must end.
 */
export function sidebarLoadPlan({ msSinceLastFetch, chatCount }: SidebarLoadInput): SidebarLoadPlan {
  if (msSinceLastFetch > SIDEBAR_REFETCH_AFTER_MS || chatCount === 0) return { fetch: true, endInitialLoad: false };
  return { fetch: false, endInitialLoad: true };
}
