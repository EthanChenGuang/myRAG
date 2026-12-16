import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isMultiTenant } from '@/lib/deployment-mode';

/**
 * Organization types matching the database schema
 */
/**
 * System prompt override settings for workspace
 */
export interface SystemPromptSettings {
  enabled: boolean;
  useFullPrompt: boolean;
  fullPrompt?: string;
  preContext?: string;
  postContext?: string;
  updatedAt?: string;
  updatedBy?: string;
}

/**
 * Organization settings structure
 */
export interface OrganizationSettings {
  systemPrompt?: SystemPromptSettings;
  [key: string]: any;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  is_personal: boolean;
  subscription_tier: 'free' | 'pro' | 'enterprise';
  storage_limit_bytes: number;
  max_documents: number;
  max_monthly_messages: number;
  max_team_members: number;
  settings?: OrganizationSettings;
  created_at: string;
  updated_at: string;
  user_role?: 'owner' | 'admin' | 'member' | 'viewer';
}

export interface OrganizationMember {
  id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  email?: string;
  name?: string;
  created_at: string;
}

export interface TeamInvitation {
  id: string;
  email: string;
  role: 'admin' | 'member' | 'viewer';
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  token: string;
  expires_at: string;
  created_at: string;
  invite_url?: string;
}

interface OrganizationState {
  // THREE-TIER WORKSPACE ARCHITECTURE
  // 1. Personal Workspace (Flat) - No organization, user_id isolation
  // 2. Personal Projects - is_personal: true, owner only, can be converted to collaborative
  // 3. Collaborative Projects - is_personal: false (via shareOrganization), multi-member

  // Personal workspace mode: no organizations, user_id isolation
  isPersonalMode: boolean;

  // Current active organization (null in personal mode)
  currentOrganization: Organization | null;

  // Personal organizations (is_personal: true, owner only)
  personalOrganizations: Organization[];

  // Collaborative organizations (is_personal: false, multi-member - converted from personal)
  teamOrganizations: Organization[];

  // All organizations combined
  allOrganizations: Organization[];

  // Loading states
  isLoading: boolean;
  isLoadingMembers: boolean;
  isLoadingInvites: boolean;

  // Members and invitations for current org
  members: OrganizationMember[];
  invitations: TeamInvitation[];

  // Error state
  error: string | null;

  // Signed-in user the cached organization data belongs to
  ownerUserId: string | null;

  // The user picked the current workspace in the switcher (persisted per user)
  workspaceChoiceExplicit: boolean;

  // Actions
  bindUser: (userId: string | null) => void;
  fetchOrganizations: () => Promise<void>;
  _loadOrganizations: () => Promise<void>;
  setCurrentOrganization: (orgId: string | null) => Promise<void>; // null = personal mode
  switchToPersonalWorkspace: () => void;
  createPersonalOrganization: (name: string) => Promise<Organization | null>;
  shareOrganization: (orgId: string) => Promise<boolean>; // Convert personal → collaborative
  updateOrganization: (orgId: string, updates: Partial<Organization>) => Promise<boolean>;
  deleteOrganization: (orgId: string) => Promise<boolean>;

  // Member management
  fetchMembers: (orgId: string) => Promise<void>;
  addMember: (orgId: string, userId: string, role: string) => Promise<boolean>;
  updateMemberRole: (orgId: string, userId: string, role: string) => Promise<boolean>;
  removeMember: (orgId: string, userId: string) => Promise<boolean>;

  // Invitation management
  fetchInvitations: (orgId: string) => Promise<void>;
  createInvitation: (orgId: string, email: string, role: string) => Promise<TeamInvitation | null>;
  revokeInvitation: (orgId: string, email: string) => Promise<boolean>;

  // Utility
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  isPersonalMode: true, // Default to personal mode until we fetch orgs
  currentOrganization: null,
  personalOrganizations: [],
  teamOrganizations: [],
  allOrganizations: [],
  isLoading: false,
  isLoadingMembers: false,
  isLoadingInvites: false,
  members: [],
  invitations: [],
  error: null,
  ownerUserId: null as string | null,
  workspaceChoiceExplicit: false,
};

const STORAGE_KEY = 'organization-storage';

const LAST_WORKSPACE_PREFIX = 'myrag:last-workspace:';

/** Remembers the user's last workspace choice on this browser; it survives sign-out. Storage errors are ignored. */
function rememberWorkspace(userId: string | null, orgId: string | null): void {
  if (!userId) return;
  try {
    globalThis.localStorage?.setItem(LAST_WORKSPACE_PREFIX + userId, JSON.stringify({ orgId }));
  } catch {
    // storage unavailable
  }
}

/** The remembered choice: an organization id, null for the personal workspace, undefined when none or unreadable. */
function rememberedWorkspace(userId: string | null): string | null | undefined {
  if (!userId) return undefined;
  try {
    const raw = globalThis.localStorage?.getItem(LAST_WORKSPACE_PREFIX + userId);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { orgId?: unknown };
    if (parsed.orgId === null) return null;
    return typeof parsed.orgId === 'string' ? parsed.orgId : undefined;
  } catch {
    return undefined;
  }
}

let inflightFetch: { userId: string | null; promise: Promise<void> } | null = null;

type DefaultWorkspace = { kind: 'personal'; explicit: boolean } | { kind: 'organization'; org: Organization; explicit: boolean };

async function readJson(url: string): Promise<any | null> {
  try {
    const response = await fetch(url, { credentials: 'same-origin' });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Default workspace for a multi-tenant user who has not picked one in this browser: the workspace recorded on the
 * server, else the first collaborative organization when the personal workspace holds no documents. Any failed
 * request keeps the personal workspace. Only the default changes; every scoped request is still checked server-side.
 */
async function chooseDefaultWorkspace(allOrgs: Organization[], teams: Organization[]): Promise<DefaultWorkspace> {
  const preferences = await readJson('/api/user/preferences');
  if (preferences && typeof preferences === 'object' && 'current_organization_id' in preferences) {
    const saved = preferences.current_organization_id;
    if (saved === null) return { kind: 'personal', explicit: true };
    const org = allOrgs.find((o) => o.id === saved);
    if (org) return { kind: 'organization', org, explicit: true };
  }

  const personal = await readJson('/api/documents?organization_id=null');
  if (personal && Array.isArray(personal.documents) && personal.documents.length === 0) {
    return { kind: 'organization', org: teams[0], explicit: false };
  }
  return { kind: 'personal', explicit: false };
}

export const useOrganizationStore = create<OrganizationState>()(
  persist(
    (set, get) => ({
      ...initialState,

      bindUser: (userId: string | null) => {
        if (userId === null) {
          set({ ...initialState });
          try {
            globalThis.localStorage?.removeItem(STORAGE_KEY);
          } catch {
            // storage unavailable
          }
          return;
        }
        if (get().ownerUserId === userId) return;
        set({ ...initialState, ownerUserId: userId });
      },

      fetchOrganizations: () => {
        const boundUser = get().ownerUserId;
        if (inflightFetch && inflightFetch.userId === boundUser) return inflightFetch.promise;
        const promise = get()._loadOrganizations().finally(() => {
          if (inflightFetch?.promise === promise) inflightFetch = null;
        });
        inflightFetch = { userId: boundUser, promise };
        return promise;
      },

      _loadOrganizations: async () => {
        let requestedFor = get().ownerUserId;
        const isStale = () => get().ownerUserId !== requestedFor;
        set({ isLoading: true, error: null });

        try {
          // A bound user comes from the auth provider; the API authenticates by cookie.
          // Unbound callers check the session first.
          let hasSession = requestedFor !== null;
          if (!hasSession) {
            const { createClient } = await import('@/lib/supabase/client');
            const supabase = createClient();
            const { data: { session } } = await supabase.auth.getSession();
            if (isStale()) return;
            const sessionUserId = session?.user?.id ?? null;
            if (sessionUserId) {
              get().bindUser(sessionUserId);
              requestedFor = sessionUserId;
              set({ isLoading: true, error: null });
              hasSession = true;
            }
          }

          if (!hasSession) {
            // User not authenticated, set to personal mode and skip API call
            set({
              isPersonalMode: true,
              currentOrganization: null,
              personalOrganizations: [],
              teamOrganizations: [],
              allOrganizations: [],
              isLoading: false,
            });
            console.log('User not authenticated, staying in personal mode');
            return;
          }

          const response = await fetch('/api/organizations', {
            credentials: 'same-origin',
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to fetch organizations');
          }

          const data = await response.json();
          if (isStale()) return;

          // THREE-TIER WORKSPACE ARCHITECTURE
          // Separate personal projects from collaborative projects
          const allOrgs = data.all || [];
          const personalProjects = allOrgs.filter((o: Organization) => o.is_personal === true);
          const collaborativeProjects = allOrgs.filter((o: Organization) => o.is_personal === false);

          const hasOrganizations = allOrgs.length > 0;
          const currentOrg = get().currentOrganization;
          const wasInPersonalMode = get().isPersonalMode;

          if (!hasOrganizations) {
            // Personal mode: user has no organizations
            set({
              isPersonalMode: true,
              currentOrganization: null,
              personalOrganizations: [],
              teamOrganizations: [],
              allOrganizations: [],
              isLoading: false,
            });
            console.log('User in flat personal workspace mode (no organizations)');
          } else {
            // Has organizations: check current mode
            const isCurrentOrgValid = allOrgs.find((o: Organization) => o.id === currentOrg?.id);

            let defaultWorkspace: DefaultWorkspace = { kind: 'personal', explicit: false };
            const remembered =
              wasInPersonalMode && !isCurrentOrgValid && !get().workspaceChoiceExplicit
                ? rememberedWorkspace(requestedFor)
                : undefined;
            const rememberedOrg = typeof remembered === 'string'
              ? allOrgs.find((o: Organization) => o.id === remembered)
              : undefined;
            if (remembered === null) {
              defaultWorkspace = { kind: 'personal', explicit: true };
            } else if (rememberedOrg) {
              defaultWorkspace = { kind: 'organization', org: rememberedOrg, explicit: true };
            } else if (
              wasInPersonalMode &&
              !isCurrentOrgValid &&
              !get().workspaceChoiceExplicit &&
              collaborativeProjects.length > 0 &&
              isMultiTenant()
            ) {
              defaultWorkspace = await chooseDefaultWorkspace(allOrgs, collaborativeProjects);
              if (isStale()) return;
            }

            if (defaultWorkspace.kind === 'organization') {
              set({
                isPersonalMode: false,
                currentOrganization: defaultWorkspace.org,
                personalOrganizations: personalProjects,
                teamOrganizations: collaborativeProjects,
                allOrganizations: allOrgs,
                workspaceChoiceExplicit: get().workspaceChoiceExplicit || defaultWorkspace.explicit,
                isLoading: false,
              });
              console.log('[Workspace] Opened an organization workspace by default');
            } else if (wasInPersonalMode && !isCurrentOrgValid) {
              // If user was explicitly in personal mode (e.g., after deletion), keep them there
              set({
                isPersonalMode: true,
                currentOrganization: null,
                personalOrganizations: personalProjects,
                teamOrganizations: collaborativeProjects,
                allOrganizations: allOrgs,
                workspaceChoiceExplicit: get().workspaceChoiceExplicit || defaultWorkspace.explicit,
                isLoading: false,
              });
              console.log(`Staying in Default Workspace. Available: ${personalProjects.length} personal project(s) and ${collaborativeProjects.length} collaborative project(s)`);
            } else {
              set({
                isPersonalMode: false,
                personalOrganizations: personalProjects,
                teamOrganizations: collaborativeProjects,
                allOrganizations: allOrgs,
                // Keep current org if still valid, otherwise pick first
                currentOrganization: isCurrentOrgValid || allOrgs[0],
                isLoading: false,
              });
              console.log(`User has ${personalProjects.length} personal project(s) and ${collaborativeProjects.length} collaborative project(s)`);
            }
          }
        } catch (error: any) {
          if (isStale()) return;
          set({
            error: error.message || 'Failed to fetch organizations',
            isLoading: false,
          });
        }
      },

      setCurrentOrganization: async (orgId: string | null) => {
        if (orgId === null) {
          // Switch to personal workspace
          set({
            currentOrganization: null,
            isPersonalMode: true,
            workspaceChoiceExplicit: true,
            error: null
          });
          rememberWorkspace(get().ownerUserId, null);
          console.log('Switched to personal workspace');
          try {
            await fetch('/api/user/preferences', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({ current_organization_id: null }),
            });
          } catch (error) {
            console.error('Failed to persist organization preference:', error);
          }
          return;
        }

        const org = get().allOrganizations.find(o => o.id === orgId);

        if (!org) {
          set({ error: 'Organization not found' });
          return;
        }

        set({
          currentOrganization: org,
          isPersonalMode: false,
          workspaceChoiceExplicit: true,
          error: null
        });
        rememberWorkspace(get().ownerUserId, orgId);

        // Persist preference to server
        try {
          await fetch('/api/user/preferences', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ current_organization_id: orgId }),
          });
        } catch (error) {
          console.error('Failed to persist organization preference:', error);
        }
      },

      switchToPersonalWorkspace: () => {
        set({
          currentOrganization: null,
          isPersonalMode: true,
          error: null
        });
        console.log('Switched to Default Workspace');
      },

      createPersonalOrganization: async (name: string) => {
        set({ isLoading: true, error: null });

        try {
          // Generate slug from name: lowercase, replace spaces/special chars with hyphens
          const slug = name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');

          const response = await fetch('/api/organizations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ name, slug, is_personal: true }),
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to create personal project');
          }

          const newOrg = await response.json();

          // Refresh organizations list
          await get().fetchOrganizations();

          // Switch to new organization
          await get().setCurrentOrganization(newOrg.id);

          set({ isLoading: false });
          return newOrg;
        } catch (error: any) {
          set({
            error: error.message || 'Failed to create personal project',
            isLoading: false,
          });
          return null;
        }
      },

      shareOrganization: async (orgId: string) => {
        set({ error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}/share`, {
            method: 'POST',
            credentials: 'same-origin',
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to share organization');
          }

          // Refresh organizations to reflect the change
          await get().fetchOrganizations();
          return true;
        } catch (error: any) {
          set({ error: error.message || 'Failed to share organization' });
          return false;
        }
      },

      updateOrganization: async (orgId: string, updates: Partial<Organization>) => {
        set({ error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(updates),
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to update organization');
          }

          // Refresh organizations
          await get().fetchOrganizations();
          return true;
        } catch (error: any) {
          set({ error: error.message || 'Failed to update organization' });
          return false;
        }
      },

      deleteOrganization: async (orgId: string) => {
        set({ error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}`, {
            method: 'DELETE',
            credentials: 'same-origin',
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to delete organization');
          }

          // Switch to personal workspace if we deleted the current org
          if (get().currentOrganization?.id === orgId) {
            get().switchToPersonalWorkspace();
          }

          // Refresh organizations
          await get().fetchOrganizations();
          return true;
        } catch (error: any) {
          set({ error: error.message || 'Failed to delete organization' });
          return false;
        }
      },

      fetchMembers: async (orgId: string) => {
        set({ isLoadingMembers: true, error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}/members`, {
            credentials: 'same-origin',
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to fetch members');
          }

          const members = await response.json();
          set({ members, isLoadingMembers: false });
        } catch (error: any) {
          set({
            error: error.message || 'Failed to fetch members',
            isLoadingMembers: false,
          });
        }
      },

      addMember: async (orgId: string, userId: string, role: string) => {
        set({ error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}/members`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ user_id: userId, role }),
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to add member');
          }

          // Refresh members
          await get().fetchMembers(orgId);
          return true;
        } catch (error: any) {
          set({ error: error.message || 'Failed to add member' });
          return false;
        }
      },

      updateMemberRole: async (orgId: string, userId: string, role: string) => {
        set({ error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}/members/${userId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ role }),
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to update member role');
          }

          // Refresh members
          await get().fetchMembers(orgId);
          return true;
        } catch (error: any) {
          set({ error: error.message || 'Failed to update member role' });
          return false;
        }
      },

      removeMember: async (orgId: string, userId: string) => {
        set({ error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}/members/${userId}`, {
            method: 'DELETE',
            credentials: 'same-origin',
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to remove member');
          }

          // Refresh members
          await get().fetchMembers(orgId);
          return true;
        } catch (error: any) {
          set({ error: error.message || 'Failed to remove member' });
          return false;
        }
      },

      fetchInvitations: async (orgId: string) => {
        set({ isLoadingInvites: true, error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}/invites`, {
            credentials: 'same-origin',
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to fetch invitations');
          }

          const invitations = await response.json();
          set({ invitations, isLoadingInvites: false });
        } catch (error: any) {
          set({
            error: error.message || 'Failed to fetch invitations',
            isLoadingInvites: false,
          });
        }
      },

      createInvitation: async (orgId: string, email: string, role: string) => {
        set({ error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}/invites`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ email, role }),
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to create invitation');
          }

          const invitation = await response.json();

          // Refresh invitations
          await get().fetchInvitations(orgId);
          return invitation;
        } catch (error: any) {
          set({ error: error.message || 'Failed to create invitation' });
          return null;
        }
      },

      revokeInvitation: async (orgId: string, email: string) => {
        set({ error: null });

        try {
          const response = await fetch(`/api/organizations/${orgId}/invites?email=${encodeURIComponent(email)}`, {
            method: 'DELETE',
            credentials: 'same-origin',
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to revoke invitation');
          }

          // Refresh invitations
          await get().fetchInvitations(orgId);
          return true;
        } catch (error: any) {
          set({ error: error.message || 'Failed to revoke invitation' });
          return false;
        }
      },

      clearError: () => set({ error: null }),

      reset: () => set(initialState),
    }),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({
        ownerUserId: state.ownerUserId,
        workspaceChoiceExplicit: state.workspaceChoiceExplicit,
        isPersonalMode: state.isPersonalMode,
        currentOrganization: state.currentOrganization,
        personalOrganizations: state.personalOrganizations,
        teamOrganizations: state.teamOrganizations,
        allOrganizations: state.allOrganizations,
      }),
    }
  )
);
