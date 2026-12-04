import { getSupabaseAdmin } from '@/lib/supabase';
import { logger } from '@/lib/logger';
import { nangoPipeline } from './document-adapter';
import type { DeletionMode, DeletionOrigin } from './change-feed';
import { raiseSourceAlert } from './source-alerts';
import { env } from '@/lib/env';
import {
    nangoOwnerScope,
    purgeLineage,
    queueConfigFromProcessEnv,
    recomputeDirtyDupClusters,
    removeDocumentObjects,
    scopeKey,
    softDeleteLineage,
    type DocumentObjectRow,
} from '@/lib/rag';

/** Process deletions in batches to avoid timeouts; also the most file ids one change-feed call removes (D-33). */
export const DELETION_BATCH_SIZE = 50;

type SupabaseAdmin = NonNullable<ReturnType<typeof getSupabaseAdmin>>;

/** The connection a deletion runs for, as stored in nango_connections. Owner and mode are read from this row only. */
export interface SourceConnectionRow {
    /** nango_connections.id */
    id: string;
    /** nango_connections.connection_id (the Nango connection id, documents.source_connection_id) */
    connection_id: string;
    user_id: string;
    provider: string;
    deletion_mode?: string | null;
}

export interface SourceDeletionResult {
    /** Sync records removed after their lineage removal succeeded. */
    removed: number;
    /** Sync records kept because the removal failed; the next run retries them. */
    failed: number;
    /** File ids beyond the batch size that this call did not look at (change-feed and admin calls only). */
    deferred: number;
    /**
     * Change-feed purges above RAG_SOURCE_PURGE_DAILY_CAP (D-49): kept with their sync records and held in a paused run
     * for admin confirmation. Handled for the cursor. Present only when the cap held something back.
     */
    held?: number;
}

export interface SyncRecordRow {
    id: string;
    file_id: string;
    file_name: string;
    document_id: string | null;
}

export interface SourceDeletionOptions {
    /** Tests and the canary pass a PGlite admin; production callers never pass it. */
    admin?: SupabaseAdmin;
    /** Sync records the caller already loaded with the same filter (the listing diff of a sync). */
    records?: readonly SyncRecordRow[];
}

const SYNC_RECORD_COLUMNS = 'id, file_id, file_name, document_id';
const SYNCED_STATUSES = ['completed', 'processing'];
const SOURCE_RECONCILE = 'Source Reconcile';

export function deletionModeOf(connection: Pick<SourceConnectionRow, 'deletion_mode'>): DeletionMode {
    const mode = connection.deletion_mode;
    return mode === 'soft' || mode === 'purge' ? mode : null;
}

/** The tenant key of the connection owner, or null when the owner cannot be a tenant. */
export function connectionTenantKey(connection: Pick<SourceConnectionRow, 'user_id'>): string | null {
    const owner = nangoOwnerScope({ ownerUserId: connection.user_id });
    return owner.ok ? scopeKey(owner.scope) : null;
}

function resolveAdmin(admin: SupabaseAdmin | undefined): SupabaseAdmin {
    const resolved = admin ?? getSupabaseAdmin();
    if (!resolved) {
        throw new Error('Supabase admin client not available');
    }
    return resolved;
}

/**
 * Read the connection a deletion runs for. The owner and the deletion mode come from this row, never from a request.
 * Returns null when the row does not exist for this owner or the read failed.
 */
export async function loadSourceConnection(
    admin: SupabaseAdmin | null | undefined,
    connectionId: string,
    userId: string,
    options: { admin?: SupabaseAdmin } = {}
): Promise<SourceConnectionRow | null> {
    const client = resolveAdmin(options.admin ?? admin ?? undefined);
    const { data, error } = await client
        .from('nango_connections')
        .select('id, connection_id, user_id, provider, deletion_mode')
        .eq('connection_id', connectionId)
        .eq('user_id', userId)
        .limit(1);
    if (error) {
        logger.error('Nango', `Failed to read connection ${connectionId}`, { code: (error as { code?: string }).code ?? null });
        return null;
    }
    const row = ((data ?? []) as SourceConnectionRow[])[0];
    return row && typeof row.user_id === 'string' && row.user_id !== '' ? row : null;
}

export interface ReconcileRunCounts {
    listed?: number;
    total?: number;
    candidates?: number;
    error_code?: string;
}

/**
 * Bookkeeping through rag_source_reconcile_run_record (0721). A failure is logged with its code and never blocks a
 * removal that was allowed. Candidate ids are capped at the column limit; the count keeps the full number.
 */
export async function recordReconcileRun(
    admin: SupabaseAdmin,
    connection: SourceConnectionRow,
    tenantKey: string | null,
    origin: 'sync' | 'scheduled' | 'change_feed' | 'admin',
    status: 'completed' | 'incomplete' | 'failed' | 'awaiting_confirmation',
    counts: ReconcileRunCounts,
    candidateFileIds: readonly string[] = []
): Promise<{ runId: string | null }> {
    if (tenantKey === null) {
        logger.warn(SOURCE_RECONCILE, 'Run not recorded: the connection owner cannot be a tenant', { connectionId: connection.id });
        return { runId: null };
    }
    try {
        const { data, error } = await admin.rpc('rag_source_reconcile_run_record', {
            p_tenant_key: tenantKey,
            p_connection_id: connection.id,
            p_origin: origin,
            p_status: status,
            p_counts: counts,
            p_candidate_file_ids: candidateFileIds.slice(0, 2000),
        });
        if (error) {
            logger.warn(SOURCE_RECONCILE, 'Run not recorded', { connectionId: connection.id, origin, status, code: (error as { code?: string }).code ?? null });
            return { runId: null };
        }
        const row = (Array.isArray(data) ? data[0] : data) as { run_id?: unknown } | null | undefined;
        return { runId: typeof row?.run_id === 'string' ? row.run_id : null };
    } catch (error) {
        logger.warn(SOURCE_RECONCILE, 'Run not recorded', { connectionId: connection.id, origin, status, code: (error as { code?: string } | null)?.code ?? null });
        return { runId: null };
    }
}

async function loadSyncRecords(admin: SupabaseAdmin, connection: SourceConnectionRow, fileIds: readonly string[]): Promise<SyncRecordRow[] | null> {
    const { data, error } = await admin
        .from('nango_sync_records')
        .select(SYNC_RECORD_COLUMNS)
        .eq('connection_id', connection.connection_id)
        .eq('user_id', connection.user_id)
        .in('status', SYNCED_STATUSES)
        .in('file_id', [...fileIds]);
    if (error) {
        logger.error('Nango', 'Failed to fetch sync records for deletion', { code: (error as { code?: string }).code ?? null });
        return null;
    }
    return (data ?? []) as SyncRecordRow[];
}

async function deleteSyncRecord(admin: SupabaseAdmin, record: SyncRecordRow, userId: string): Promise<boolean> {
    const { error } = await admin.from('nango_sync_records').delete().eq('id', record.id).eq('user_id', userId);
    if (error) {
        logger.error('Nango', `Failed to delete sync record ${record.id}`, error);
        return false;
    }
    return true;
}

/**
 * The one deletion entry point (D-03). The owner and the mode come from the connection row; the tenant is the owner's
 * (nangoOwnerScope); lineages are found by identity within this connection (collectNangoLineageIds); a sync record is
 * deleted only after its lineage removal succeeded, so a failure is retried by the next run. Idempotent: file ids
 * without a sync record change nothing.
 */
export async function applySourceDeletions(
    connection: SourceConnectionRow,
    fileIds: readonly string[],
    origin: DeletionOrigin,
    options: SourceDeletionOptions = {}
): Promise<SourceDeletionResult> {
    const admin = resolveAdmin(options.admin);
    const unique = Array.from(new Set(fileIds.filter((fileId) => typeof fileId === 'string' && fileId !== '')));
    const limit = origin === 'reconcile' ? unique.length : DELETION_BATCH_SIZE;
    const selected = unique.slice(0, limit);
    const result: SourceDeletionResult = { removed: 0, failed: 0, deferred: unique.length - selected.length };
    if (selected.length === 0) return result;

    const wanted = new Set(selected);
    const loaded = options.records ? [...options.records] : await loadSyncRecords(admin, connection, selected);
    if (loaded === null) {
        result.failed = selected.length;
        return result;
    }
    const records = loaded.filter((record) => wanted.has(record.file_id));
    const mode = deletionModeOf(connection);

    if (mode === 'soft') {
        const tenantKey = connectionTenantKey(connection);
        for (const record of records) {
            const removed =
                tenantKey !== null &&
                (await softDeleteNangoLineages(admin, tenantKey, connection.connection_id, record.file_id, connection.user_id)) &&
                (await deleteSyncRecord(admin, record, connection.user_id));
            if (removed) result.removed++;
            else result.failed++;
        }
    } else if (mode === 'purge') {
        // D-08, D-11: purge mode withdraws every store of the lineage; a sync record stays until its purge succeeded.
        const tenantKey = connectionTenantKey(connection);
        const cap = origin === 'change_feed' ? sourcePurgeDailyCap() : 0;
        if (cap > 0 && records.length > 0) {
            await applyCappedPurge(admin, connection, tenantKey, records, cap, result);
        } else {
            for (const record of records) {
                const removed =
                    tenantKey !== null &&
                    (await purgeNangoLineages(admin, tenantKey, connection, record.file_id)) &&
                    (await deleteSyncRecord(admin, record, connection.user_id));
                if (removed) result.removed++;
                else result.failed++;
            }
        }
    } else {
        // Unified: lineages are removed inside the tenant of the connection owner only. An owner that cannot be a tenant
        // deletes nothing.
        let tenantKey: string | null = null;
        let refused = false;
        if (nangoPipeline() === 'unified') {
            tenantKey = connectionTenantKey(connection);
            refused = tenantKey === null;
        }
        if (refused) {
            logger.error('Nango', 'Source deletion skipped: owner scope refused');
            result.failed = records.length;
        } else {
            for (const record of records) {
                const removed = await applyDefaultDeletion(record, {
                    supabaseAdmin: admin,
                    tenantKey,
                    connectionId: connection.connection_id,
                    userId: connection.user_id,
                });
                if (removed) result.removed++;
                else result.failed++;
            }
        }
    }

    if (origin === 'change_feed') {
        await recordReconcileRun(admin, connection, connectionTenantKey(connection), 'change_feed', result.failed > 0 ? 'failed' : 'completed', {
            listed: selected.length,
            candidates: records.length,
            ...(result.failed > 0 ? { error_code: 'removal_failed' } : {}),
        }, records.map((record) => record.file_id));
    }
    return result;
}

const DEFAULT_PURGE_DAILY_CAP = 0;
let warnedCap = false;

/** RAG_SOURCE_PURGE_DAILY_CAP: 0 (off) or a positive integer; anything else is 0 (D-49). */
export function parsePurgeDailyCap(raw: string | undefined): number {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!/^[0-9]{1,9}$/.test(trimmed)) return DEFAULT_PURGE_DAILY_CAP;
    return Number(trimmed);
}

/** The configured daily cap on change-feed purges per connection; an invalid value warns once and is 0 (off). */
export function sourcePurgeDailyCap(): number {
    const raw = env.RAG_SOURCE_PURGE_DAILY_CAP as string | undefined;
    const cap = parsePurgeDailyCap(raw);
    if (!warnedCap && cap === DEFAULT_PURGE_DAILY_CAP && raw !== undefined && raw.trim() !== '' && !/^0+$/.test(raw.trim())) {
        warnedCap = true;
        logger.warn(SOURCE_RECONCILE, 'RAG_SOURCE_PURGE_DAILY_CAP is not a non-negative integer; using 0 (off)');
    }
    return cap;
}

function rpcCode(error: unknown): string | null {
    return (error as { code?: string } | null)?.code ?? null;
}

/**
 * The purge arm under the daily cap (D-49). The allowance is reserved in SQL before anything is purged; the records
 * above it are held in the connection's paused run before the granted ones are purged, and failed purges give their
 * reservation back. A failing reserve or hold call purges nothing and reports the batch failed, so the cursor stays.
 */
async function applyCappedPurge(
    admin: SupabaseAdmin,
    connection: SourceConnectionRow,
    tenantKey: string | null,
    records: readonly SyncRecordRow[],
    cap: number,
    result: SourceDeletionResult
): Promise<void> {
    if (tenantKey === null) {
        result.failed += records.length;
        return;
    }
    let granted: number;
    try {
        const { data, error } = await admin.rpc('rag_source_purge_reserve', {
            p_tenant_key: tenantKey,
            p_connection_id: connection.id,
            p_requested: records.length,
            p_cap: cap,
        });
        const value = Array.isArray(data) ? data[0] : data;
        if (error || typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
            logger.error(SOURCE_RECONCILE, 'Purge allowance not reserved; nothing purged', { connectionId: connection.id, code: rpcCode(error) });
            result.failed += records.length;
            return;
        }
        granted = Math.min(value, records.length);
    } catch (error) {
        logger.error(SOURCE_RECONCILE, 'Purge allowance not reserved; nothing purged', { connectionId: connection.id, code: rpcCode(error) });
        result.failed += records.length;
        return;
    }

    const allowed = records.slice(0, granted);
    const held = records.slice(granted);
    if (held.length > 0) {
        let holdOk = false;
        try {
            const { error } = await admin.rpc('rag_source_purge_hold', {
                p_tenant_key: tenantKey,
                p_connection_id: connection.id,
                p_file_ids: held.map((record) => record.file_id),
                p_cap: cap,
            });
            holdOk = !error;
            if (error) logger.error(SOURCE_RECONCILE, 'Purges above the daily cap not held; nothing purged', { connectionId: connection.id, code: rpcCode(error) });
        } catch (error) {
            logger.error(SOURCE_RECONCILE, 'Purges above the daily cap not held; nothing purged', { connectionId: connection.id, code: rpcCode(error) });
        }
        if (!holdOk) {
            await releasePurgeAllowance(admin, connection, tenantKey, granted);
            result.failed += records.length;
            return;
        }
    }

    let failed = 0;
    for (const record of allowed) {
        const removed =
            (await purgeNangoLineages(admin, tenantKey, connection, record.file_id)) &&
            (await deleteSyncRecord(admin, record, connection.user_id));
        if (removed) result.removed++;
        else failed++;
    }
    result.failed += failed;
    if (failed > 0) await releasePurgeAllowance(admin, connection, tenantKey, failed);
    if (held.length > 0) {
        result.held = held.length;
        logger.warn(SOURCE_RECONCILE, 'Change-feed purges above the daily cap held for confirmation', {
            connectionId: connection.id,
            held: held.length,
            cap,
        });
        await raiseSourceAlert(connection, 'paused', { held: held.length, cap }, { admin });
    }
}

async function releasePurgeAllowance(admin: SupabaseAdmin, connection: SourceConnectionRow, tenantKey: string, count: number): Promise<void> {
    if (count <= 0) return;
    try {
        const { error } = await admin.rpc('rag_source_purge_release', {
            p_tenant_key: tenantKey,
            p_connection_id: connection.id,
            p_count: count,
        });
        if (error) logger.warn(SOURCE_RECONCILE, 'Purge allowance not released', { connectionId: connection.id, count, code: rpcCode(error) });
    } catch (error) {
        logger.warn(SOURCE_RECONCILE, 'Purge allowance not released', { connectionId: connection.id, count, code: rpcCode(error) });
    }
}

export function orphanUsesSoftDelete(): boolean {
    if (nangoPipeline() !== 'unified') return false;
    try {
        return queueConfigFromProcessEnv().ingestAsync;
    } catch {
        return false;
    }
}

export async function collectNangoLineageIds(
    supabaseAdmin: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
    tenantKey: string,
    connectionId: string,
    fileId: string
): Promise<string[]> {
    const lineageIds = new Set<string>();
    for (const column of ['source_key', 'source_file_id'] as const) {
        const { data, error } = await supabaseAdmin
            .from('documents')
            .select('id, lineage_id')
            .eq('tenant_key', tenantKey)
            .eq('source', 'nango')
            .eq('source_connection_id', connectionId)
            .eq(column, fileId);
        if (error) throw error;
        for (const row of (data ?? []) as Array<{ id: string; lineage_id: string | null }>) {
            lineageIds.add(row.lineage_id ?? row.id);
        }
    }
    return Array.from(lineageIds);
}

export async function softDeleteNangoLineages(
    supabaseAdmin: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
    tenantKey: string,
    connectionId: string,
    fileId: string,
    userId: string
): Promise<boolean> {
    try {
        const lineages = await collectNangoLineageIds(supabaseAdmin, tenantKey, connectionId, fileId);
        if (lineages.length === 0) return true;
        const owner = nangoOwnerScope({ ownerUserId: userId });
        if (!owner.ok) return false;
        const signal = AbortSignal.timeout(120_000);
        for (const lineageId of lineages) {
            const result = await softDeleteLineage(owner.scope, lineageId, 'nango', { signal });
            if (!result.ok) return false;
        }
        return true;
    } catch (error) {
        logger.error('Nango', `Failed to soft-delete the lineage of ${fileId}`, error);
        return false;
    }
}

/**
 * Purge mode (D-08, D-11): every lineage of the file inside the owner's tenant is purged through purgeLineage with the
 * source sync of this connection as the actor. Returns false on the first failure, so the sync record is kept and
 * the next run retries. A source-sync purge leaves no tombstone (D-35).
 */
export async function purgeNangoLineages(
    supabaseAdmin: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
    tenantKey: string,
    connection: Pick<SourceConnectionRow, 'id' | 'connection_id' | 'user_id'>,
    fileId: string
): Promise<boolean> {
    try {
        const lineages = await collectNangoLineageIds(supabaseAdmin, tenantKey, connection.connection_id, fileId);
        if (lineages.length === 0) return true;
        const owner = nangoOwnerScope({ ownerUserId: connection.user_id });
        if (!owner.ok || scopeKey(owner.scope) !== tenantKey) return false;
        for (const lineageId of lineages) {
            const result = await purgeLineage(
                owner.scope,
                lineageId,
                { kind: 'source_sync', id: connection.id },
                { code: 'source_deleted' },
                { signal: AbortSignal.timeout(120_000) }
            );
            if (!result.ok) {
                logger.error('Nango', 'Source purge failed', { connectionId: connection.id, lineageId, reason: result.reason });
                return false;
            }
        }
        return true;
    } catch (error) {
        logger.error('Nango', 'Source purge failed', { connectionId: connection.id, error: error instanceof Error ? error.name : 'unknown' });
        return false;
    }
}

/**
 * Delete every version of the files a source no longer has, inside one tenant. A file is found by its identity
 * (the provider file id of this connection), never by the document id a sync record holds: that id can name another
 * lineage when ingest reported a duplicate of an older, unrelated document. Returns false when a delete failed, so
 * the caller keeps the sync record and the next sync retries.
 */
export async function deleteNangoLineages(
    supabaseAdmin: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
    tenantKey: string,
    connectionId: string,
    fileId: string,
    ownerUserId?: string
): Promise<boolean> {
    try {
        const lineages = await collectNangoLineageIds(supabaseAdmin, tenantKey, connectionId, fileId);
        if (lineages.length === 0) return true;
        const { data: versions, error: versionsError } = await supabaseAdmin
            .from('documents')
            .select('id, version, lineage_id, original_path, processing_state')
            .in('lineage_id', lineages)
            .eq('tenant_key', tenantKey)
            .eq('source', 'nango');
        if (versionsError) throw versionsError;
        const versionRows = (versions ?? []) as DocumentObjectRow[];
        const versionIds = versionRows.map((version) => version.id);

        if (versionIds.length > 0) {
            const { error: chunksError } = await supabaseAdmin.from('document_chunks').delete().in('document_id', versionIds);
            if (chunksError) throw chunksError;
        }
        const { error: documentsError } = await supabaseAdmin
            .from('documents')
            .delete()
            .in('lineage_id', lineages)
            .eq('tenant_key', tenantKey)
            .eq('source', 'nango');
        if (documentsError) throw documentsError;
        // DATA-21: the chunk delete marked the lineages' duplicate clusters dirty; switch-gated and never fails the delete.
        if (ownerUserId !== undefined) {
            const owner = nangoOwnerScope({ ownerUserId });
            if (owner.ok && scopeKey(owner.scope) === tenantKey) {
                await recomputeDirtyDupClusters(owner.scope, { signal: AbortSignal.timeout(120_000) });
            }
        }
        // Best effort and after the rows: the originals and parse files of the removed versions leave the private bucket.
        await removeDocumentObjects({ tenantKey, rows: versionRows });
        return true;
    } catch (error) {
        logger.error('Nango', `Failed to delete the lineage of ${fileId}`, error);
        return false;
    }
}

export interface DefaultDeletionContext {
    supabaseAdmin: SupabaseAdmin;
    /** The owner's tenant under the unified pipeline; null under legacy (the sync record's document id is deleted). */
    tenantKey: string | null;
    connectionId: string;
    userId: string;
}

/**
 * The unset deletion mode (D-08, D-28): the body of today's orphan loop, moved unchanged. Under unified the lineage is
 * soft-deleted (async on) or deleted with every version (async off); under legacy the document the sync record names.
 * Returns true when the sync record was deleted.
 */
export async function applyDefaultDeletion(record: SyncRecordRow, ctx: DefaultDeletionContext): Promise<boolean> {
    const { supabaseAdmin, tenantKey, connectionId, userId } = ctx;
    let deleted = false;
    try {
        if (tenantKey !== null) {
            const removed = orphanUsesSoftDelete()
                ? await softDeleteNangoLineages(supabaseAdmin, tenantKey, connectionId, record.file_id, userId)
                : await deleteNangoLineages(supabaseAdmin, tenantKey, connectionId, record.file_id, userId);
            if (!removed) {
                return deleted;
            }
        } else if (record.document_id) {
            // Delete the document if it exists (CASCADE will handle chunks)
            const { error: docDeleteError } = await supabaseAdmin
                .from('documents')
                .delete()
                .eq('id', record.document_id)
                .eq('user_id', userId) // Safety: ensure user owns the document
                .eq('source', 'nango'); // Safety: only delete Nango-sourced documents

            if (docDeleteError) {
                logger.error('Nango', `Failed to delete document ${record.document_id}`, docDeleteError);
                // Continue with other deletions even if one fails
            } else {
                logger.debug('Nango', 'Deleted document', { documentId: record.document_id, syncRecordId: record.id });
            }
        }

        // Delete the sync record
        const { error: syncDeleteError } = await supabaseAdmin
            .from('nango_sync_records')
            .delete()
            .eq('id', record.id)
            .eq('user_id', userId); // Safety: ensure user owns the record

        if (syncDeleteError) {
            logger.error('Nango', `Failed to delete sync record ${record.id}`, syncDeleteError);
        } else {
            deleted = true;
            logger.debug('Nango', 'Deleted sync record', { syncRecordId: record.id });
        }

    } catch (recordError) {
        logger.error('Nango', 'Error deleting orphaned record', { syncRecordId: record.id, error: recordError instanceof Error ? recordError.name : 'unknown' });
        // Continue with other deletions
    }
    return deleted;
}

/** Pause floor (D-09): a removal of fewer documents than this is never paused, so a 1-of-2 removal goes through. */
export const MASS_DELETE_FLOOR = 5;
const DEFAULT_MAX_DELETE_SHARE = 0.3;
let warnedShare = false;

/** RAG_SOURCE_RECONCILE_MAX_DELETE_SHARE: a number above 0 and at most 1; anything else is the default 0.3. */
export function parseMaxDeleteShare(raw: string | undefined): number {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    const value = trimmed === '' ? Number.NaN : Number(trimmed);
    return Number.isFinite(value) && value > 0 && value <= 1 ? value : DEFAULT_MAX_DELETE_SHARE;
}

function maxDeleteShare(): number {
    const raw = env.RAG_SOURCE_RECONCILE_MAX_DELETE_SHARE as string | undefined;
    const share = parseMaxDeleteShare(raw);
    if (!warnedShare && raw !== undefined && raw.trim() !== '' && share === DEFAULT_MAX_DELETE_SHARE && Number(raw) !== DEFAULT_MAX_DELETE_SHARE) {
        warnedShare = true;
        logger.warn('RAG Config', 'RAG_SOURCE_RECONCILE_MAX_DELETE_SHARE is not a number in (0, 1]; using 0.3');
    }
    return share;
}

export function shouldPauseListingRemoval(orphans: number, total: number, share: number): boolean {
    return orphans >= MASS_DELETE_FLOOR && orphans > share * total;
}

export interface ListingGuardInput {
    connection: SourceConnectionRow;
    orphanFileIds: readonly string[];
    /** The connection's sync records the listing was compared with. */
    totalRecords: number;
    listedCount?: number;
    /** sync: inside a sync; scheduled: the scheduled source reconcile (plan 06.3-11). */
    origin: 'sync' | 'scheduled';
    complete: boolean;
    /** Defaults to RAG_SOURCE_RECONCILE_MAX_DELETE_SHARE. */
    share?: number;
    admin?: SupabaseAdmin;
}

interface OpenAwaitingRun {
    candidateCount: number;
    fileIds: string[];
}

/**
 * The connection's newest unexpired share-pause awaiting_confirmation run of the owner's tenant, or null. A read failure is logged
 * and answers null, so the caller keeps the pre-merge behaviour.
 */
async function readOpenAwaitingRun(admin: SupabaseAdmin, connection: SourceConnectionRow, tenantKey: string | null): Promise<OpenAwaitingRun | null> {
    if (tenantKey === null) return null;
    try {
        const { data, error } = await admin
            .from('rag_source_reconcile_runs')
            .select('id, candidate_count, candidate_file_ids, created_at, expires_at, pause_reason')
            .eq('connection_id', connection.id)
            .eq('tenant_key', tenantKey)
            .eq('status', 'awaiting_confirmation');
        if (error) {
            logger.warn(SOURCE_RECONCILE, 'Open paused run not read', { connectionId: connection.id, code: (error as { code?: string }).code ?? null });
            return null;
        }
        const now = Date.now();
        const open = ((data ?? []) as Array<Record<string, unknown>>)
            .filter((row) => {
                // The purge daily-cap hold (0729) is its own run and never a merge target.
                if (row.pause_reason === 'purge_daily_cap') return false;
                const expires = typeof row.expires_at === 'string' ? Date.parse(row.expires_at) : Number.NaN;
                return Number.isFinite(expires) && expires > now;
            })
            .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')) || String(b.id ?? '').localeCompare(String(a.id ?? '')))[0];
        if (!open) return null;
        const fileIds = Array.isArray(open.candidate_file_ids) ? open.candidate_file_ids.filter((id): id is string => typeof id === 'string' && id !== '') : [];
        const count = typeof open.candidate_count === 'number' && Number.isFinite(open.candidate_count) ? open.candidate_count : fileIds.length;
        return { candidateCount: Math.max(count, fileIds.length), fileIds };
    } catch (error) {
        logger.warn(SOURCE_RECONCILE, 'Open paused run not read', { connectionId: connection.id, code: (error as { code?: string } | null)?.code ?? null });
        return null;
    }
}

function mergeCandidates(open: OpenAwaitingRun, fileIds: readonly string[]): { fileIds: string[]; count: number } {
    const known = new Set(open.fileIds);
    const added = Array.from(new Set(fileIds)).filter((fileId) => !known.has(fileId));
    return { fileIds: [...open.fileIds, ...added], count: open.candidateCount + added.length };
}

/**
 * D-06.3-09 (owner decision 2026-12-04): deletions that arrive while the connection has an open paused run are merged
 * into that run and the merged set is re-guarded against the delete share. When the merged set still pauses, the new
 * ids are recorded into the open run (migration 1025 merges the record, keeps the run id and its window) and nothing is
 * removed; otherwise the open run is left for the admin and the caller removes its own ids. Without an open run the
 * answer is { merged: false, paused: false } and nothing is recorded.
 */
export async function mergeIntoOpenPausedRun(input: {
    connection: SourceConnectionRow;
    fileIds: readonly string[];
    totalRecords: number;
    share?: number;
    admin?: SupabaseAdmin;
}): Promise<{ open: boolean; paused: boolean }> {
    const admin = resolveAdmin(input.admin);
    const tenantKey = connectionTenantKey(input.connection);
    const open = await readOpenAwaitingRun(admin, input.connection, tenantKey);
    if (open === null) return { open: false, paused: false };
    const merged = mergeCandidates(open, input.fileIds);
    if (!shouldPauseListingRemoval(merged.count, input.totalRecords, input.share ?? maxDeleteShare())) return { open: true, paused: false };
    logger.warn(SOURCE_RECONCILE, 'Deletions merged into the open paused run', {
        connectionId: input.connection.id,
        candidates: merged.count,
        total: input.totalRecords,
    });
    await recordReconcileRun(admin, input.connection, tenantKey, 'sync', 'awaiting_confirmation', { total: input.totalRecords, candidates: merged.count }, merged.fileIds);
    return { open: true, paused: true };
}

/**
 * The mass-delete pause of D-09 for full-listing removals. A listing diff that would remove more than the share of the
 * connection's sync records and at least the floor removes nothing: it records an awaiting_confirmation run with the
 * candidate file ids and raises a source alert. Otherwise it records the run (completed, or incomplete when the
 * listing was cut) and lets the caller remove. Bookkeeping failures are logged and never change the decision.
 */
export async function guardListingRemoval(input: ListingGuardInput): Promise<{ paused: boolean }> {
    const admin = resolveAdmin(input.admin);
    const share = input.share ?? maxDeleteShare();
    const orphans = input.orphanFileIds.length;
    const tenantKey = connectionTenantKey(input.connection);
    const listed = input.listedCount !== undefined ? { listed: input.listedCount } : {};
    const counts: ReconcileRunCounts = { ...listed, total: input.totalRecords, candidates: orphans };
    // D-06.3-09: with a paused run open, the merged set is what the share guards; a pause joins that run (no second alert).
    const open = orphans > 0 ? await readOpenAwaitingRun(admin, input.connection, tenantKey) : null;
    if (open !== null) {
        const merged = mergeCandidates(open, input.orphanFileIds);
        if (shouldPauseListingRemoval(merged.count, input.totalRecords, share)) {
            logger.warn(SOURCE_RECONCILE, 'Listing removal merged into the open paused run', {
                connectionId: input.connection.id,
                candidates: merged.count,
                total: input.totalRecords,
            });
            await recordReconcileRun(admin, input.connection, tenantKey, input.origin, 'awaiting_confirmation', { ...listed, total: input.totalRecords, candidates: merged.count }, merged.fileIds);
            return { paused: true };
        }
    } else if (shouldPauseListingRemoval(orphans, input.totalRecords, share)) {
        logger.warn(SOURCE_RECONCILE, 'Listing removal paused for confirmation', {
            connectionId: input.connection.id,
            candidates: orphans,
            total: input.totalRecords,
        });
        await recordReconcileRun(admin, input.connection, tenantKey, input.origin, 'awaiting_confirmation', counts, input.orphanFileIds);
        await raiseSourceAlert(input.connection, 'paused', { candidates: orphans, total: input.totalRecords }, { admin });
        return { paused: true };
    }
    await recordReconcileRun(admin, input.connection, tenantKey, input.origin, input.complete ? 'completed' : 'incomplete', counts);
    return { paused: false };
}
