export interface SidebarLoadInput {
  msSinceLastFetch: number;
  chatCount: number;
}

export interface SidebarLoadPlan {
  fetch: boolean;
  endInitialLoad: boolean;
}

export function sidebarLoadPlan(_input: SidebarLoadInput): SidebarLoadPlan {
  return { fetch: true, endInitialLoad: false };
}
