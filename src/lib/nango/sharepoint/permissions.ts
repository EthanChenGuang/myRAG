import { graphGet, pathAndQueryOf, type GraphTransport } from './graph';
import { CONNECTOR_MAX_PRINCIPALS } from '@/lib/rag';
import type { SourceErrorKind, SourcePrincipal } from '../permission-sync';

/**
 * SharePoint Online / OneDrive for Business item permissions (Phase 6.3, D-23, DATA-25). One proxied
 * GET /v1.0/drives/{drive}/items/{item}/permissions per item, paged through @odata.nextLink, mapped to the source
 * principals that syncSourcePermissions hands to Phase 4.3's applyConnectorAccess. Anything that cannot be named as a
 * principal the connector map or a sharing rule can resolve is `unresolved`, which applyConnectorAccess treats as
 * unmapped: the document falls back to its owner and the tenant admins. Ids and addresses never reach a log line.
 */

/** Most permission pages read for one item; more means the list is cut short and the document fails closed. */
const MAX_PAGES = 50;

export class PermissionReadError extends Error {
    constructor(readonly kind: SourceErrorKind) {
        super(`source permission read failed: ${kind}`);
        this.name = 'PermissionReadError';
    }
}

export interface ReadItemPermissionsOptions {
    signal?: AbortSignal;
    deadline?: number;
    now?: () => number;
    sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const GRAPH_ID = /^[A-Za-z0-9!_.,-]{1,256}$/;

function graphId(value: string): string {
    if (!GRAPH_ID.test(value) || /^\.+$/.test(value)) throw new PermissionReadError('malformed');
    return encodeURIComponent(value);
}

/**
 * Every permission of one drive item. A failed, malformed or cut-short page throws: a partial list could leave out an
 * entry that would have closed the document. No `Prefer` header is sent (deltashowsharingchanges is not used).
 */
export async function readItemPermissions(
    transport: GraphTransport,
    driveId: string,
    itemId: string,
    options: ReadItemPermissionsOptions = {},
): Promise<Record<string, unknown>[]> {
    const permissions: Record<string, unknown>[] = [];
    let endpoint: string | null = `/v1.0/drives/${graphId(driveId)}/items/${graphId(itemId)}/permissions`;
    for (let page = 0; endpoint !== null && page < MAX_PAGES; page++) {
        let data: unknown;
        try {
            data = (await graphGet(transport, endpoint, options)).data;
        } catch (error) {
            if ((error as { name?: string } | null)?.name === 'AbortError') throw error;
            const status = (error as { status?: unknown } | null)?.status;
            throw new PermissionReadError(status === 401 || status === 403 ? 'missing_scope' : 'fetch_failed');
        }
        if (!isRecord(data) || !Array.isArray(data.value)) throw new PermissionReadError('malformed');
        for (const entry of data.value) {
            if (!isRecord(entry)) throw new PermissionReadError('malformed');
            permissions.push(entry);
        }
        if (permissions.length > CONNECTOR_MAX_PRINCIPALS) throw new PermissionReadError('too_many');
        const next = data['@odata.nextLink'];
        if (next === undefined || next === null || next === '') return permissions;
        if (typeof next !== 'string') throw new PermissionReadError('malformed');
        try {
            endpoint = pathAndQueryOf(next);
        } catch {
            throw new PermissionReadError('malformed');
        }
    }
    throw new PermissionReadError('incomplete');
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * One identity set (grantedToV2, a grantedToIdentitiesV2 entry, or the deprecated grantedTo) as a principal: an Entra
 * group by object id, a SharePoint site group by drive and id (its id is unique only within the site, so it never
 * matches a group of another site), else a user (or site user) by address. Group facets come first: SharePoint adds a
 * siteUser facet, the site's view of the same principal, next to a group. Anything else is unresolved.
 */
function identityPrincipal(identity: unknown, driveId: string): SourcePrincipal {
    if (!isRecord(identity)) return { kind: 'unresolved' };
    if (isRecord(identity.group)) {
        const group = text(identity.group.id);
        return group ? { kind: 'group', id: group } : { kind: 'unresolved' };
    }
    if (isRecord(identity.siteGroup)) {
        const siteGroup = text(identity.siteGroup.id);
        return siteGroup ? { kind: 'group', id: `site-group:${driveId}:${siteGroup}` } : { kind: 'unresolved' };
    }
    const user = isRecord(identity.user) ? identity.user : null;
    const siteUser = isRecord(identity.siteUser) ? identity.siteUser : null;
    if (user || siteUser) {
        const address = (text(user?.email) || text(siteUser?.email)).toLowerCase();
        return address.includes('@') ? { kind: 'user', address } : { kind: 'unresolved' };
    }
    return { kind: 'unresolved' };
}

/** Graph and SharePoint role values that grant at least read on an item; an entry without one is unresolved (LR-03). */
const READ_ROLES = new Set(['read', 'write', 'owner', 'member', 'sp.owner', 'sp.member', 'sp.full control', 'sp.edit', 'sp.contribute', 'sp.view']);

function grantsRead(permission: Record<string, unknown>): boolean {
    return Array.isArray(permission.roles) && permission.roles.some((role) => typeof role === 'string' && READ_ROLES.has(role.trim().toLowerCase()));
}

function linkPrincipals(permission: Record<string, unknown>, link: Record<string, unknown>, driveId: string): SourcePrincipal[] {
    const scope = text(link.scope);
    if (scope === 'anonymous') return [{ kind: 'anyone' }];
    if (scope === 'existingAccess') return [];
    if (scope === 'users') {
        const v2 = permission.grantedToIdentitiesV2;
        const identities = Array.isArray(v2) && v2.length > 0 ? v2 : permission.grantedToIdentities;
        if (!Array.isArray(identities) || identities.length === 0) return [{ kind: 'unresolved' }];
        return identities.map((identity) => identityPrincipal(identity, driveId));
    }
    // An organization link (or an unknown scope) names no principal the connector map or a sharing rule resolves.
    return [{ kind: 'unresolved' }];
}

const principalKey = (principal: SourcePrincipal): string => {
    if (principal.kind === 'user') return `user:${principal.address}`;
    if ('id' in principal) return `${principal.kind}:${principal.id}`;
    return principal.kind;
};

/**
 * Maps Graph item permissions to source principals: grantedToV2 is preferred over the deprecated grantedTo, inherited
 * entries (inheritedFrom set) count like direct ones, and an entry needs a known read-or-higher role. A sharing link maps only where a sharing
 * rule kind exists (anonymous to `anyone`; a specific-people link to its identities); every other link is unresolved.
 */
export function mapSharePointPermissions(permissions: readonly Record<string, unknown>[], driveId: string): SourcePrincipal[] {
    const principals: SourcePrincipal[] = [];
    const seen = new Set<string>();
    for (const permission of permissions) {
        const link = permission.link;
        let found: SourcePrincipal[];
        if (!grantsRead(permission)) found = [{ kind: 'unresolved' }];
        else if (isRecord(link)) found = linkPrincipals(permission, link, driveId);
        else if (permission.grantedToV2 !== undefined && permission.grantedToV2 !== null) found = [identityPrincipal(permission.grantedToV2, driveId)];
        else found = [identityPrincipal(permission.grantedTo, driveId)];
        for (const principal of found) {
            const key = principalKey(principal);
            if (seen.has(key)) continue;
            seen.add(key);
            principals.push(principal);
        }
    }
    return principals;
}

/**
 * D-23, Research Q8: for a caller that is not the item owner Graph returns only the permissions that apply to the
 * caller. A list without an `owner` role entry is treated as that partial view: the document fails closed. Any owner
 * entry counts, an inherited site owners group included, so a partial view can still map; it only ever omits entries,
 * so it never maps wider than the source grants.
 */
export function isRestrictedPermissionList(permissions: readonly Record<string, unknown>[]): boolean {
    return !permissions.some((permission) => Array.isArray(permission.roles) && permission.roles.some((role) => typeof role === 'string' && role.toLowerCase() === 'owner'));
}
