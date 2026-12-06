import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sidebarLoadPlan } from '@/components/ui/sidebar-load-plan';

const root = path.resolve(__dirname, '../..');
const sidebar = readFileSync(path.join(root, 'src/components/ui/sidebar.tsx'), 'utf8');

describe('sidebar chat list after a fetch made elsewhere', () => {
  it('fetches when nothing is loaded or the data is stale', () => {
    expect(sidebarLoadPlan({ msSinceLastFetch: 60_000, chatCount: 3 }).fetch).toBe(true);
    expect(sidebarLoadPlan({ msSinceLastFetch: 1_000, chatCount: 0 }).fetch).toBe(true);
  });

  it('skips a refetch of fresh data but still ends the loading skeleton', () => {
    // After the first message, the chat-created event fetches the list (debouncedFetch) without touching the
    // sidebar's loading flag; opening the sidebar two seconds later must show that list, not skeleton rows.
    expect(sidebarLoadPlan({ msSinceLastFetch: 2_066, chatCount: 1 })).toEqual({ fetch: false, endInitialLoad: true });
  });

  it('the open effect acts on the plan in both branches', () => {
    const effect = sidebar.slice(sidebar.indexOf('// Simplified initial load - single source of truth'), sidebar.indexOf('// Initialize all folders as collapsed'));
    expect(effect).toMatch(/sidebarLoadPlan\(\{ msSinceLastFetch: timeSinceLastFetch, chatCount: chats\.length \}\)/);
    const skip = effect.slice(effect.indexOf('} else if (plan.endInitialLoad) {'));
    expect(skip).toMatch(/dispatch\(\{ type: 'SET_INITIAL_LOAD', value: false \}\)/);
    expect(skip).toMatch(/dispatch\(\{ type: 'SET_HAS_FETCHED', value: true \}\)/);
  });
});
