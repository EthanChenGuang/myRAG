import { getNango } from './client';
import { getSupabaseAdmin } from '@/lib/supabase';
import { nangoPipeline, processDocumentWithMetadata } from './document-adapter';
import { fetchFileContent } from './file-fetcher';
import { purgeTombstoneCheck, skipByTombstone, unchangedRecordWithdrawn } from './purge-tombstone';
import { notionWorkspaceId, syncSourcePermissions, type PermissionSyncSummary, type SyncSourcePermissionsInput } from './permission-sync';
import {
    applySourceDeletions,
    connectionTenantKey,
    guardListingRemoval,
    loadSourceConnection,
    recordReconcileRun,
    type SourceConnectionRow,
    type SyncRecordRow,
} from './source-deletions';
import { PROVIDER_CONFIG, type NangoFileRecord, type SupportedProvider, type SyncStats } from './types';
import { isSharePointEnabled, isSharePointProvider } from './sharepoint/config';
import { listSharePointFiles, syncSharePointConnection, type SharePointSyncHooks } from './sharepoint/sync';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import {
    nangoOwnerScope,
    type ConnectorProvider,
} from '@/lib/rag';

const SUPPORTED_EXTENSIONS = (env.NANGO_SUPPORTED_FILE_TYPES || 'pdf,doc,docx,txt,md').split(',');
const MAX_FILES_PER_SYNC = parseInt(env.NANGO_MAX_FILES_PER_SYNC || '100');

// Google Drive MIME types that we can process
const GOOGLE_DRIVE_SUPPORTED_MIMETYPES = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'text/html',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    // Google Docs native formats (will be exported)
    'application/vnd.google-apps.document',
    'application/vnd.google-apps.spreadsheet',
    'application/vnd.google-apps.presentation',
];

/**
 * Check if a file has a supported extension
 */
function isSupportedFile(filename: string): boolean {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    return SUPPORTED_EXTENSIONS.includes(ext);
}

/**
 * Check if a Google Drive file is supported by MIME type
 */
function isSupportedGoogleDriveFile(mimeType: string, name: string): boolean {
    // Check by MIME type first
    if (GOOGLE_DRIVE_SUPPORTED_MIMETYPES.includes(mimeType)) {
        return true;
    }
    // Fallback to extension check
    return isSupportedFile(name);
}

/**
 * Google Drive file record from API
 */
interface GoogleDriveFile {
    id: string;
    name: string;
    mimeType: string;
    modifiedTime?: string;
    size?: string;
    parents?: string[];
    webViewLink?: string;
}

type SupabaseAdmin = NonNullable<ReturnType<typeof getSupabaseAdmin>>;

const PERMISSION_STEP_TIMEOUT_MS = 60_000;

/** The sharing context of one sync run: who owns the copies, and the per-run memo for values read once per sync. */
interface PermissionRun {
    provider: ConnectorProvider | null;
    connectionId: string;
    userId: string;
    /** Notion: the connection's workspace id, read on first use and shared by every page of this run (never across requests). */
    notionWorkspace?: () => Promise<string | null>;
}

function permissionRun(provider: string, connectionId: string, userId: string): PermissionRun {
    const known = provider === 'google-drive' || provider === 'dropbox' || provider === 'notion' ? provider : null;
    const run: PermissionRun = { provider: known, connectionId, userId };
    if (known === 'notion') {
        let memo: Promise<string | null> | undefined;
        run.notionWorkspace = () => (memo ??= notionWorkspaceId(connectionId));
    }
    return run;
}

/** Provider data the reader would otherwise fetch again: the Dropbox shared folder of a file, the Notion page object already read. */
interface PermissionSource {
    parentSharedFolderId?: string | null;
    notionPage?: Record<string, unknown>;
    /** SharePoint / OneDrive: the sync run's Graph transport and the item's drive (D-23). */
    graph?: SyncSourcePermissionsInput['graph'];
}

/** The owner-only label a new or changed connector file is written with, so it is never wider than its source before the step maps it (D-20). */
function ownerOnlyLabel(userId: string): string[] {
    return [`u:${userId.toLowerCase()}`];
}

/**
 * A document id from a sync record or ingest names this file's own copy only when it is a nango document of this connection and file:
 * ingest can answer with the id of an unrelated duplicate, whose label the connector must never change.
 */
async function isOwnConnectorDocument(supabaseAdmin: SupabaseAdmin, run: PermissionRun, fileId: string, documentId: string): Promise<boolean> {
    const { data } = await supabaseAdmin
        .from('documents')
        .select('id, user_id, source, source_connection_id, source_file_id, source_key')
        .eq('id', documentId)
        .single();
    const row = data as { user_id?: unknown; source?: unknown; source_connection_id?: unknown; source_file_id?: unknown; source_key?: unknown } | null;
    if (!row) return false;
    return (
        row.source === 'nango' &&
        row.source_connection_id === run.connectionId &&
        row.user_id === run.userId &&
        (row.source_file_id === fileId || row.source_key === fileId)
    );
}

/**
 * D-20: maps the source sharing of one processed file onto its document and stores the summary (counts and kinds, no address) on the sync
 * record. A document that fell back to its owner counts in stats.failClosed. Throws only when even the closed fallback could not be applied.
 */
async function syncSourcePermissionsForFile(
    supabaseAdmin: SupabaseAdmin,
    run: PermissionRun,
    fileId: string,
    documentId: string | null | undefined,
    stats: SyncStats,
    source: PermissionSource = {},
): Promise<PermissionSyncSummary | null> {
    if (typeof documentId !== 'string' || documentId === '') return null;
    if (run.provider === null) {
        // No sharing reader for this provider: the copy keeps the owner-only label it was written with.
        logger.warn('Nango', 'No sharing reader for this provider; the document stays with its owner', { provider: 'unsupported' });
        return null;
    }
    if (!(await isOwnConnectorDocument(supabaseAdmin, run, fileId, documentId))) {
        logger.warn('Nango', 'Permission step skipped: the document is not this file\'s connector copy', { provider: run.provider });
        return null;
    }
    const owner = nangoOwnerScope({ ownerUserId: run.userId });
    if (!owner.ok) throw new Error(`Connection owner cannot be a tenant (${owner.reason})`);
    const summary = await syncSourcePermissions(
        { provider: run.provider, connectionId: run.connectionId, fileId, documentId, ownerUserId: run.userId, scope: owner.scope, ...source },
        {
            access: { db: () => supabaseAdmin, signal: AbortSignal.timeout(PERMISSION_STEP_TIMEOUT_MS) },
            ...(run.notionWorkspace ? { notionWorkspace: run.notionWorkspace } : {}),
        },
    );
    if (summary.failClosed) stats.failClosed++;
    const { data: record } = await supabaseAdmin
        .from('nango_sync_records')
        .select('metadata')
        .eq('user_id', run.userId)
        .eq('file_id', fileId)
        .single();
    const metadata = record && typeof (record as { metadata?: unknown }).metadata === 'object' && (record as { metadata?: unknown }).metadata !== null
        ? ((record as { metadata: Record<string, unknown> }).metadata)
        : {};
    await supabaseAdmin
        .from('nango_sync_records')
        .update({ metadata: { ...metadata, access: summary } })
        .eq('user_id', run.userId)
        .eq('file_id', fileId);
    return summary;
}

/**
 * The permission step on a file's existing document when no new version is written: before the not-modified skip (a failure counts as
 * failed, the record stays), and after a failed ingest (the failure is already counted), so the old copy never keeps a wider label.
 */
async function syncSourcePermissionsSafely(
    supabaseAdmin: SupabaseAdmin,
    run: PermissionRun,
    fileId: string,
    documentId: string | null | undefined,
    stats: SyncStats,
    countFailure: boolean,
    source: PermissionSource = {},
): Promise<void> {
    try {
        await syncSourcePermissionsForFile(supabaseAdmin, run, fileId, documentId, stats, source);
    } catch (error) {
        if (countFailure) stats.failed++;
        logger.error('Nango', 'Permission step failed for an unchanged file', { provider: run.provider, error: error instanceof Error ? error.name : 'unknown' });
    }
}

/** Most listing pages one run reads; a folder with more than this many pages is treated as cut short. */
const MAX_LISTING_PAGES = 200;

/**
 * Fetch every file of a Google Drive folder through the proxy API, following nextPageToken. `complete` is false when a later page failed
 * or the page limit was reached: the list is then a prefix of the folder and must not be used to decide that a file is gone.
 */
async function fetchGoogleDriveFiles(
    connectionId: string,
    folderId?: string
): Promise<{ files: GoogleDriveFile[]; complete: boolean }> {
    const nango = getNango();

    // Build query - get files from specific folder or root
    let query = "trashed = false";
    if (folderId) {
        query += ` and '${folderId}' in parents`;
    }

    const files: GoogleDriveFile[] = [];
    let pageToken: string | undefined;
    for (let page = 0; page < MAX_LISTING_PAGES; page++) {
        try {
            const response = await nango.proxy({
                providerConfigKey: 'google-drive',
                connectionId: connectionId,
                method: 'GET',
                endpoint: '/drive/v3/files',
                params: {
                    q: query,
                    pageSize: MAX_FILES_PER_SYNC.toString(),
                    fields: 'nextPageToken,files(id,name,mimeType,modifiedTime,size,parents,webViewLink)',
                    orderBy: 'modifiedTime desc',
                    ...(pageToken ? { pageToken } : {}),
                },
            });
            const data = response.data as { files?: GoogleDriveFile[]; nextPageToken?: string };
            files.push(...(data.files || []));
            if (!data.nextPageToken) return { files, complete: true };
            pageToken = data.nextPageToken;
        } catch (error) {
            logger.error('Nango', 'Failed to fetch Google Drive files', error);
            if (page === 0) throw error;
            return { files, complete: false };
        }
    }
    logger.error('Nango', `Google Drive listing stopped after ${MAX_LISTING_PAGES} pages`);
    return { files, complete: false };
}

interface SourceSeenInput {
    userId: string;
    connectionId: string;
    fileId: string;
    /** The document a sync record or the ingest named; the legacy fallback when no tenant key applies. */
    documentId: string | null | undefined;
    modifiedAt?: string | null;
    etag?: string | null;
}

/**
 * D-07: stamp the current documents of a listed file with when the source last showed it, and the modification time
 * and revision tag when the provider reported them. One update and never a select; a failure is logged and ignored.
 * Under unified the rows are found by identity in the owner's tenant; under legacy by the document id, as the legacy
 * deletion does.
 */
async function markSourceSeen(supabaseAdmin: SupabaseAdmin, input: SourceSeenInput): Promise<void> {
    if (!input.documentId) return;
    const values: Record<string, string> = { source_last_seen_at: new Date().toISOString() };
    const modified = input.modifiedAt ? new Date(input.modifiedAt) : null;
    if (modified && !Number.isNaN(modified.getTime())) values.source_modified_at = modified.toISOString();
    if (typeof input.etag === 'string' && input.etag !== '') values.source_etag = input.etag.slice(0, 512);
    try {
        const tenantKey = nangoPipeline() === 'unified' ? connectionTenantKey({ user_id: input.userId }) : null;
        const query = supabaseAdmin.from('documents').update(values);
        const { error } = tenantKey !== null
            ? await query
                .eq('tenant_key', tenantKey)
                .eq('source', 'nango')
                .eq('source_connection_id', input.connectionId)
                .eq('source_key', input.fileId)
                .eq('is_current', true)
            : await query
                .eq('id', input.documentId)
                .eq('user_id', input.userId)
                .eq('source', 'nango');
        if (error) logger.debug('Nango', 'Source seen time not stored', { code: (error as { code?: string }).code ?? null });
    } catch (error) {
        logger.debug('Nango', 'Source seen time not stored', { error: error instanceof Error ? error.name : 'unknown' });
    }
}

/** The shared helpers the SharePoint / OneDrive sync uses (sharepoint/sync.ts). */
function sharePointHooks(): SharePointSyncHooks {
    return {
        markSourceSeen,
        isSupportedFile,
        ownerOnlyLabel,
        processDocument: processDocumentWithMetadata,
        fetchContent: (provider, connectionId, file) => fetchFileContent(provider, connectionId, file),
        syncPermissions: (admin, input, stats) =>
            syncSourcePermissionsForFile(
                admin,
                { provider: input.provider, connectionId: input.connectionId, userId: input.userId },
                input.fileId,
                input.documentId,
                stats,
                { graph: { transport: input.transport, driveId: input.driveId, signal: input.signal } },
            ),
    };
}

/**
 * Delete documents that no longer exist in the source (Google Drive)
 * This handles the case where files are deleted from Google Drive
 * and we need to clean up our database to stay in sync.
 * The listing diff goes through the mass-delete pause (D-09) and then the one deletion entry point (D-03). A listing
 * that did not complete removes nothing in every deletion mode and records one incomplete run (D-48).
 */
async function deleteOrphanedDocuments(
    connectionId: string,
    userId: string,
    currentFileIds: Set<string>,
    supabaseAdmin: ReturnType<typeof getSupabaseAdmin>,
    connection: SourceConnectionRow | null | undefined,
    listingComplete: boolean,
    listing: { origin?: 'sync' | 'scheduled'; outcome?: { paused: boolean } } = {}
): Promise<number> {
    if (!supabaseAdmin) {
        throw new Error('Supabase admin client not available');
    }

    let deletedCount = 0;

    // Unified: lineages are removed inside the tenant of the connection owner only. An owner that cannot be a tenant
    // deletes nothing.
    if (nangoPipeline() === 'unified') {
        const owner = nangoOwnerScope({ ownerUserId: userId });
        if (!owner.ok) {
            logger.error('Nango', `Orphan deletion skipped: owner scope refused (${owner.reason})`);
            return 0;
        }
    }

    if (listingComplete !== true) {
        logger.error('Nango', 'Orphan deletion skipped: listing incomplete', {
            connectionId,
            provider: connection?.provider ?? null,
        });
        try {
            const source = connection ?? (await loadSourceConnection(supabaseAdmin, connectionId, userId));
            if (source && source.user_id === userId) {
                await recordReconcileRun(supabaseAdmin, source, connectionTenantKey(source), listing.origin ?? 'sync', 'incomplete', {
                    listed: currentFileIds.size,
                });
            }
        } catch (error) {
            logger.warn('Nango', 'Incomplete listing run not recorded', { connectionId, code: (error as { code?: string } | null)?.code ?? null });
        }
        return 0;
    }

    try {
        // Get all previously synced files for this connection
        const { data: syncRecords, error: fetchError } = await supabaseAdmin
            .from('nango_sync_records')
            .select('id, file_id, file_name, document_id')
            .eq('connection_id', connectionId)
            .eq('user_id', userId)
            .in('status', ['completed', 'processing']); // Only consider successfully synced or in-progress files

        if (fetchError) {
            logger.error('Nango', 'Failed to fetch sync records for deletion check', fetchError);
            throw fetchError;
        }

        const source = connection ?? (await loadSourceConnection(supabaseAdmin, connectionId, userId));
        if (!source || source.user_id !== userId) {
            logger.error('Nango', `Orphan deletion skipped: connection row not found for ${connectionId}`);
            return 0;
        }
        const records = (syncRecords ?? []) as SyncRecordRow[];

        // Find orphaned records (files that exist in our DB but not in Google Drive anymore)
        const orphanedRecords = records.filter((record: { file_id: string }) => !currentFileIds.has(record.file_id));

        const guard = await guardListingRemoval({
            connection: source,
            orphanFileIds: orphanedRecords.map((record) => record.file_id),
            totalRecords: records.length,
            listedCount: currentFileIds.size,
            origin: listing.origin ?? 'sync',
            complete: listingComplete,
            admin: supabaseAdmin,
        });
        if (listing.outcome) listing.outcome.paused = guard.paused;

        if (records.length === 0) {
            logger.debug('Nango', 'No existing sync records found - nothing to delete');
            return 0;
        }

        if (orphanedRecords.length === 0) {
            logger.debug('Nango', 'No orphaned documents found - all synced files still exist in source');
            return 0;
        }

        if (guard.paused) {
            return 0;
        }

        logger.info('Nango', `Found ${orphanedRecords.length} orphaned documents to delete`);

        const result = await applySourceDeletions(
            source,
            orphanedRecords.map((record) => record.file_id),
            'reconcile',
            { admin: supabaseAdmin, records: orphanedRecords }
        );
        deletedCount = result.removed;

        logger.info('Nango', `Successfully deleted ${deletedCount} orphaned documents`);
        return deletedCount;

    } catch (error) {
        logger.error('Nango', 'Error during orphaned document deletion', error);
        // Don't throw - return what we managed to delete
        return deletedCount;
    }
}

/**
 * Sync documents from Google Drive using proxy API
 */
async function syncGoogleDriveDocuments(
    connectionId: string,
    userId: string,
    supabaseAdmin: ReturnType<typeof getSupabaseAdmin>,
    folderId?: string | null,
    skipOrphanDeletion: boolean = false,
    sourceConnection?: SourceConnectionRow
): Promise<SyncStats & { fileIds?: string[]; listingComplete?: boolean }> {
    const stats: SyncStats & { fileIds?: string[]; listingComplete?: boolean } = { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };

    if (!supabaseAdmin) {
        throw new Error('Supabase admin client not available');
    }

    // Require folder selection for Google Drive
    if (!folderId) {
        throw new Error('No folder selected. Please select a folder to sync from in the Connectors tab.');
    }

    try {
        // Fetch files from the selected Google Drive folder
        const listing = await fetchGoogleDriveFiles(connectionId, folderId);
        stats.listingComplete = listing.complete;
        logger.debug('Nango', `Found ${listing.files.length} files in Google Drive folder ${folderId}`);

        // Deletion detection sees every listed file; the files that are synced stay the first page, as before pagination.
        const files = listing.files.slice(0, MAX_FILES_PER_SYNC);

        // Build set of current file IDs for deletion detection
        const currentFileIds = new Set(listing.files.map(f => f.id));

        // Delete documents that no longer exist in Google Drive
        // This handles the case where user deleted files from Google Drive
        // Skip if called from multi-folder mode (will be done once at the end)
        if (!skipOrphanDeletion) {
            // An incomplete listing removes nothing and records an incomplete run (D-48).
            stats.deleted = await deleteOrphanedDocuments(
                connectionId,
                userId,
                currentFileIds,
                supabaseAdmin,
                sourceConnection,
                listing.complete
            );
        } else {
            // Return file IDs for multi-folder mode to aggregate
            stats.fileIds = listing.files.map(f => f.id);
        }

        // Filter to supported file types
        const supportedFiles = files.filter(file =>
            isSupportedGoogleDriveFile(file.mimeType, file.name)
        );
        logger.debug('Nango', `${supportedFiles.length} files are supported types`);

        const run = permissionRun('google-drive', connectionId, userId);
        for (const file of supportedFiles) {
            let existingDocumentId: string | null = null;
            let permissionsApplied = false;
            try {
                // Check if already synced and not modified
                const { data: existing } = await supabaseAdmin
                    .from('nango_sync_records')
                    .select('id, last_synced_at, metadata, document_id')
                    .eq('user_id', userId)
                    .eq('file_id', file.id)
                    .single();

                existingDocumentId = typeof existing?.document_id === 'string' ? existing.document_id : null;
                logger.debug('Nango', `File ${file.name}: existing=${existing?.id ? 'yes' : 'no'}, last_synced=${existing?.last_synced_at || 'never'}, modifiedTime=${file.modifiedTime || 'unknown'}, document_id=${existing?.document_id || 'none'}`);

                if (existing?.last_synced_at && file.modifiedTime) {
                    // Check if the document still exists before skipping
                    let documentExists = false;
                    if (existing.document_id) {
                        const { data: doc } = await supabaseAdmin
                            .from('documents')
                            .select('id')
                            .eq('id', existing.document_id)
                            .single();
                        documentExists = !!doc;
                    }

                    const lastSync = new Date(existing.last_synced_at);
                    const fileModified = new Date(file.modifiedTime);

                    if (fileModified <= lastSync && documentExists) {
                        // D-20: the content skip must not skip the sharing; the label follows a source change on the next sync.
                        permissionsApplied = true;
                        await syncSourcePermissionsSafely(supabaseAdmin, run, file.id, existing.document_id, stats, true);
                        logger.debug('Nango', `Skipping ${file.name}: not modified since last sync and document exists`);
                        await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: existing.document_id, modifiedAt: file.modifiedTime });
                        stats.skipped++;
                        continue;
                    } else if (!documentExists && existing.document_id) {
                        logger.debug('Nango', `Re-syncing ${file.name}: document was deleted`);
                    }
                }

                // Create/update sync record as processing
                // D-35: an admin-purged file stays withdrawn while it still exists at the source; a failed lookup skips it.
                if (skipByTombstone(await purgeTombstoneCheck(userId, connectionId)(file.id), stats)) continue;

                await supabaseAdmin.from('nango_sync_records').upsert({
                    user_id: userId,
                    connection_id: connectionId,
                    provider: 'google-drive',
                    file_id: file.id,
                    file_name: file.name,
                    status: 'processing',
                    metadata: {
                        mime_type: file.mimeType,
                        size: file.size ? parseInt(file.size) : undefined,
                        modified_at: file.modifiedTime,
                        web_url: file.webViewLink,
                    },
                    updated_at: new Date().toISOString(),
                }, {
                    onConflict: 'user_id,file_id',
                });

                // Convert to NangoFileRecord format for file fetcher
                const fileRecord: NangoFileRecord = {
                    id: file.id,
                    name: file.name,
                    mime_type: file.mimeType,
                    size: file.size ? parseInt(file.size) : undefined,
                    modified_at: file.modifiedTime,
                    web_url: file.webViewLink,
                };

                // Download file content via Nango proxy
                const fileBuffer = await fetchFileContent(
                    'google-drive',
                    connectionId,
                    fileRecord
                );

                // Process through existing RAG pipeline with source metadata
                const documentId = await processDocumentWithMetadata(file.name, fileBuffer, {
                    userId,
                    source: 'nango',
                    sourceProvider: 'google-drive',
                    sourceFileId: file.id,
                    sourceConnectionId: connectionId,
                    nangoConnectionId: connectionId,
                    nangoFolderId: folderId ?? undefined,
                    mimeType: file.mimeType,
                    accessKeys: ownerOnlyLabel(userId),
                });
                await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: documentId, modifiedAt: file.modifiedTime });
                permissionsApplied = true;
                await syncSourcePermissionsForFile(supabaseAdmin, run, file.id, documentId, stats);

                // Update sync record as completed
                await supabaseAdmin
                    .from('nango_sync_records')
                    .update({
                        document_id: documentId,
                        status: 'completed',
                        last_synced_at: new Date().toISOString(),
                        error_message: null,
                    })
                    .eq('user_id', userId)
                    .eq('file_id', file.id);

                stats.processed++;
                logger.debug('Nango', `Processed: ${file.name}`);

            } catch (fileError) {
                logger.error('Nango', `Failed to process: ${file.name}`, fileError);
                if (!permissionsApplied) await syncSourcePermissionsSafely(supabaseAdmin, run, file.id, existingDocumentId, stats, false);

                await supabaseAdmin
                    .from('nango_sync_records')
                    .update({
                        status: 'failed',
                        error_message: fileError instanceof Error ? fileError.message : 'Unknown error',
                    })
                    .eq('user_id', userId)
                    .eq('file_id', file.id);

                stats.failed++;
            }
        }

        return stats;
    } catch (error) {
        logger.error('Nango', 'Google Drive sync failed', error);
        throw error;
    }
}

/**
 * Sync specific Google Drive files by their IDs
 */
async function syncGoogleDriveFilesByIds(
    connectionId: string,
    userId: string,
    supabaseAdmin: ReturnType<typeof getSupabaseAdmin>,
    fileIds: string[]
): Promise<SyncStats> {
    const stats: SyncStats = { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };

    if (!supabaseAdmin) {
        throw new Error('Supabase admin client not available');
    }

    try {
        logger.debug('Nango', `Syncing ${fileIds.length} specific files from Google Drive`);

        // Fetch each file's metadata
        const nango = getNango();
        const files: GoogleDriveFile[] = [];

        for (const fileId of fileIds) {
            try {
                const response = await nango.proxy({
                    providerConfigKey: 'google-drive',
                    connectionId: connectionId,
                    method: 'GET',
                    endpoint: `/drive/v3/files/${fileId}`,
                    params: {
                        fields: 'id,name,mimeType,modifiedTime,size,parents,webViewLink',
                    },
                });

                files.push(response.data as GoogleDriveFile);
            } catch (error) {
                logger.error('Nango', `Failed to fetch file ${fileId}`, error);
                stats.failed++;
            }
        }

        logger.debug('Nango', `Successfully fetched ${files.length} file metadata records`);

        // Filter to supported file types
        const supportedFiles = files.filter(file =>
            isSupportedGoogleDriveFile(file.mimeType, file.name)
        );
        logger.debug('Nango', `${supportedFiles.length} files are supported types`);

        const run = permissionRun('google-drive', connectionId, userId);
        for (const file of supportedFiles) {
            let existingDocumentId: string | null = null;
            let permissionsApplied = false;
            try {
                // Check if already synced and not modified
                const { data: existing } = await supabaseAdmin
                    .from('nango_sync_records')
                    .select('id, last_synced_at, metadata, document_id')
                    .eq('user_id', userId)
                    .eq('file_id', file.id)
                    .single();
                existingDocumentId = typeof existing?.document_id === 'string' ? existing.document_id : null;

                if (existing?.last_synced_at && file.modifiedTime) {
                    const lastSync = new Date(existing.last_synced_at);
                    const fileModified = new Date(file.modifiedTime);
                    if (fileModified <= lastSync) {
                        if (await unchangedRecordWithdrawn(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: existingDocumentId }, stats)) continue;
                        // D-20: the content skip must not skip the sharing.
                        permissionsApplied = true;
                        await syncSourcePermissionsSafely(supabaseAdmin, run, file.id, existingDocumentId, stats, true);
                        await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: existingDocumentId, modifiedAt: file.modifiedTime });
                        stats.skipped++;
                        continue;
                    }
                }

                // Create/update sync record as processing
                // D-35: an admin-purged file stays withdrawn while it still exists at the source; a failed lookup skips it.
                if (skipByTombstone(await purgeTombstoneCheck(userId, connectionId)(file.id), stats)) continue;

                await supabaseAdmin.from('nango_sync_records').upsert({
                    user_id: userId,
                    connection_id: connectionId,
                    provider: 'google-drive',
                    file_id: file.id,
                    file_name: file.name,
                    status: 'processing',
                    metadata: {
                        mime_type: file.mimeType,
                        size: file.size ? parseInt(file.size) : undefined,
                        modified_at: file.modifiedTime,
                        web_url: file.webViewLink,
                    },
                    updated_at: new Date().toISOString(),
                }, {
                    onConflict: 'user_id,file_id',
                });

                // Convert to NangoFileRecord format for file fetcher
                const fileRecord: NangoFileRecord = {
                    id: file.id,
                    name: file.name,
                    mime_type: file.mimeType,
                    size: file.size ? parseInt(file.size) : undefined,
                    modified_at: file.modifiedTime,
                    web_url: file.webViewLink,
                };

                // Download file content via Nango proxy
                const fileBuffer = await fetchFileContent(
                    'google-drive',
                    connectionId,
                    fileRecord
                );

                // Process through existing RAG pipeline with source metadata
                const documentId = await processDocumentWithMetadata(file.name, fileBuffer, {
                    userId,
                    source: 'nango',
                    sourceProvider: 'google-drive',
                    sourceFileId: file.id,
                    sourceConnectionId: connectionId,
                    nangoConnectionId: connectionId,
                    nangoFolderId: file.parents?.[0],
                    mimeType: file.mimeType,
                    accessKeys: ownerOnlyLabel(userId),
                });
                await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: documentId, modifiedAt: file.modifiedTime });
                permissionsApplied = true;
                await syncSourcePermissionsForFile(supabaseAdmin, run, file.id, documentId, stats);

                // Update sync record as completed
                await supabaseAdmin
                    .from('nango_sync_records')
                    .update({
                        document_id: documentId,
                        status: 'completed',
                        last_synced_at: new Date().toISOString(),
                        error_message: null,
                    })
                    .eq('user_id', userId)
                    .eq('file_id', file.id);

                stats.processed++;
                logger.debug('Nango', `Processed: ${file.name}`);

            } catch (fileError) {
                logger.error('Nango', `Failed to process: ${file.name}`, fileError);
                if (!permissionsApplied) await syncSourcePermissionsSafely(supabaseAdmin, run, file.id, existingDocumentId, stats, false);

                await supabaseAdmin
                    .from('nango_sync_records')
                    .update({
                        status: 'failed',
                        error_message: fileError instanceof Error ? fileError.message : 'Unknown error',
                    })
                    .eq('user_id', userId)
                    .eq('file_id', file.id);

                stats.failed++;
            }
        }

        return stats;
    } catch (error) {
        logger.error('Nango', 'Google Drive file sync failed', error);
        throw error;
    }
}

/**
 * Sync specific Notion pages by their IDs (subpage mode)
 */
async function syncNotionPagesByIds(
    connectionId: string,
    userId: string,
    supabaseAdmin: ReturnType<typeof getSupabaseAdmin>,
    pageIds: string[],
    folderId?: string,
    run: PermissionRun = permissionRun('notion', connectionId, userId)
): Promise<SyncStats> {
    const stats: SyncStats = { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };

    if (!supabaseAdmin) {
        throw new Error('Supabase admin client not available');
    }

    const nango = getNango();

    try {
        logger.debug('Nango', `Syncing ${pageIds.length} specific Notion pages`);

        for (const pageId of pageIds) {
            let existingDocumentId: string | null = null;
            let permissionsApplied = false;
            let pageObject: Record<string, unknown> | undefined;
            try {
                // Fetch page metadata from Notion
                const pageResponse = await nango.proxy({
                    providerConfigKey: 'notion',
                    connectionId: connectionId,
                    method: 'GET',
                    endpoint: `/v1/pages/${pageId}`,
                });

                const page = pageResponse.data as any;
                pageObject = page && typeof page === 'object' ? (page as Record<string, unknown>) : undefined;
                const pageName = page.properties?.title?.title?.[0]?.plain_text ||
                    page.properties?.Name?.title?.[0]?.plain_text ||
                    'Untitled';
                const modifiedAt = page.last_edited_time;

                // Check if already synced and not modified
                const { data: existing } = await supabaseAdmin
                    .from('nango_sync_records')
                    .select('id, last_synced_at, document_id, metadata')
                    .eq('user_id', userId)
                    .eq('file_id', pageId)
                    .single();
                existingDocumentId = typeof existing?.document_id === 'string' ? existing.document_id : null;

                if (existing?.last_synced_at && modifiedAt && existing?.document_id) {
                    // Verify the document still exists
                    const { data: docExists } = await supabaseAdmin
                        .from('documents')
                        .select('id')
                        .eq('id', existing.document_id)
                        .single();

                    if (docExists) {
                        const lastSync = new Date(existing.last_synced_at);
                        const pageModified = new Date(modifiedAt);
                        if (pageModified <= lastSync) {
                            // D-20, D-21: the content skip must not skip the workspace and public mapping.
                            permissionsApplied = true;
                            await syncSourcePermissionsSafely(supabaseAdmin, run, pageId, existing.document_id, stats, true, { notionPage: pageObject });
                            await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: pageId, documentId: existing.document_id, modifiedAt: modifiedAt });
                            stats.skipped++;
                            logger.debug('Nango', `Skipping unchanged page: ${pageName}`);
                            continue;
                        }
                    } else {
                        logger.debug('Nango', `Document was deleted, re-syncing page: ${pageName}`);
                    }
                }

                // Create/update sync record as processing
                // D-35: an admin-purged file stays withdrawn while it still exists at the source; a failed lookup skips it.
                if (skipByTombstone(await purgeTombstoneCheck(userId, connectionId)(pageId), stats)) continue;

                await supabaseAdmin.from('nango_sync_records').upsert({
                    user_id: userId,
                    connection_id: connectionId,
                    provider: 'notion',
                    file_id: pageId,
                    file_name: pageName,
                    status: 'processing',
                    metadata: {
                        modified_at: modifiedAt,
                        web_url: page.url,
                    },
                    updated_at: new Date().toISOString(),
                }, {
                    onConflict: 'user_id,file_id',
                });

                // Fetch page content via file-fetcher
                const fileRecord: NangoFileRecord = {
                    id: pageId,
                    name: pageName,
                    mime_type: 'text/plain',
                    web_url: page.url,
                    modified_at: modifiedAt,
                };

                const fileBuffer = await fetchFileContent('notion', connectionId, fileRecord);

                // Process through RAG pipeline
                const documentId = await processDocumentWithMetadata(pageName, fileBuffer, {
                    userId,
                    source: 'nango',
                    sourceProvider: 'notion',
                    sourceFileId: pageId,
                    sourceConnectionId: connectionId,
                    nangoConnectionId: connectionId,
                    nangoFolderId: folderId,
                    mimeType: fileRecord.mime_type,
                    accessKeys: ownerOnlyLabel(userId),
                });
                await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: pageId, documentId: documentId, modifiedAt: modifiedAt });
                permissionsApplied = true;
                await syncSourcePermissionsForFile(supabaseAdmin, run, pageId, documentId, stats, { notionPage: pageObject });

                // Update sync record as completed
                await supabaseAdmin
                    .from('nango_sync_records')
                    .update({
                        document_id: documentId,
                        status: 'completed',
                        last_synced_at: new Date().toISOString(),
                        error_message: null,
                    })
                    .eq('user_id', userId)
                    .eq('file_id', pageId);

                stats.processed++;
                logger.debug('Nango', `Processed Notion page: ${pageName}`);

            } catch (pageError) {
                logger.error('Nango', `Failed to process Notion page ${pageId}`, pageError);
                if (!permissionsApplied) {
                    await syncSourcePermissionsSafely(supabaseAdmin, run, pageId, existingDocumentId, stats, false, { notionPage: pageObject });
                }

                await supabaseAdmin
                    .from('nango_sync_records')
                    .update({
                        status: 'failed',
                        error_message: pageError instanceof Error ? pageError.message : 'Unknown error',
                    })
                    .eq('user_id', userId)
                    .eq('file_id', pageId);

                stats.failed++;
            }
        }

        logger.debug('Nango', `Notion sync complete: ${stats.processed} processed, ${stats.failed} failed, ${stats.skipped} skipped`);
        return stats;

    } catch (error) {
        logger.error('Nango', 'Notion page sync failed', error);
        throw error;
    }
}

/**
 * Sync a Notion page and all its children (top-level mode)
 */
async function syncNotionPageWithChildren(
    connectionId: string,
    userId: string,
    supabaseAdmin: ReturnType<typeof getSupabaseAdmin>,
    parentPageId: string,
    run: PermissionRun = permissionRun('notion', connectionId, userId)
): Promise<SyncStats> {
    const stats: SyncStats = { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };

    if (!supabaseAdmin) {
        throw new Error('Supabase admin client not available');
    }

    const nango = getNango();

    try {
        logger.debug('Nango', `Syncing Notion page ${parentPageId} with children`);

        // Collect all page IDs to sync (parent + children)
        const pageIds: string[] = [parentPageId];

        // Recursively fetch child page IDs
        const childPages = await fetchNotionChildPages(nango, connectionId, parentPageId, 'Parent', 0);
        pageIds.push(...childPages.map(p => p.id));

        logger.debug('Nango', `Found ${pageIds.length} total pages to sync (1 parent + ${childPages.length} children)`);

        // Use syncNotionPagesByIds for actual syncing; every page, the parent and its children, runs syncSourcePermissions there with the
        // run's one workspace read.
        const syncResult = await syncNotionPagesByIds(connectionId, userId, supabaseAdmin, pageIds, parentPageId, run);

        return syncResult;

    } catch (error) {
        logger.error('Nango', 'Notion page with children sync failed', error);
        throw error;
    }
}

/** A provider listing. `complete` is false when the listing was cut short or failed (D-31). */
interface ProviderListing {
    files: NangoFileRecord[];
    complete: boolean;
}

/**
 * Fetch files from a provider using the appropriate method
 * Some providers have configured syncs, others require direct API access
 */
async function fetchFilesForProvider(
    nango: ReturnType<typeof getNango>,
    provider: string,
    connectionId: string,
    folderId: string
): Promise<ProviderListing> {
    try {
        // Try to use Nango's listRecords first (for providers with configured syncs)
        if (provider === 'google-drive') {
            const files = await listGoogleDriveFilesViaProxy(nango, connectionId, folderId);
            // One page of at most 100 is read: a full page may have been cut.
            return { files, complete: files.length < 100 };
        } else if (provider === 'dropbox') {
            return await listDropboxFilesViaProxy(nango, connectionId, folderId);
        } else if (provider === 'notion') {
            return await listNotionPages(nango, connectionId);
        } else {
            // Try default listRecords for unknown providers
            const providerConfig = PROVIDER_CONFIG[provider as SupportedProvider];
            const fileModel = providerConfig?.fileModel || 'files';
            try {
                const filesResponse = await nango.listRecords<NangoFileRecord>({
                    providerConfigKey: provider,
                    connectionId: connectionId,
                    model: fileModel,
                    limit: MAX_FILES_PER_SYNC,
                });
                const nextCursor = (filesResponse as { next_cursor?: string | null }).next_cursor;
                return { files: filesResponse.records || [], complete: nextCursor === null || nextCursor === undefined };
            } catch (e) {
                logger.warn('Nango', `Could not list records for ${provider}, returning empty list`, e);
                return { files: [], complete: false };
            }
        }
    } catch (error) {
        logger.error('Nango', `Failed to fetch files for ${provider}`, error);
        throw error;
    }
}

/**
 * List Google Drive files via Nango proxy API
 */
async function listGoogleDriveFilesViaProxy(
    nango: ReturnType<typeof getNango>,
    connectionId: string,
    folderId: string
): Promise<NangoFileRecord[]> {
    const query = folderId === 'root'
        ? "mimeType != 'application/vnd.google-apps.folder' and trashed = false and 'root' in parents"
        : `mimeType != 'application/vnd.google-apps.folder' and trashed = false and '${folderId}' in parents`;

    const response = await nango.proxy({
        providerConfigKey: 'google-drive',
        connectionId,
        method: 'GET',
        endpoint: '/drive/v3/files',
        params: {
            q: query,
            pageSize: '100',
            fields: 'files(id,name,mimeType,size,modifiedTime)',
        },
    });

    const data = response.data as { files?: any[] };
    const files = data.files || [];

    return files.map(file => ({
        id: file.id,
        name: file.name,
        path: file.name,
        mime_type: file.mimeType,
        size: file.size ? parseInt(file.size) : undefined,
        modified_at: file.modifiedTime,
    })) as NangoFileRecord[];
}

/**
 * List Dropbox files via Nango proxy API
 */
async function listDropboxFilesViaProxy(
    nango: ReturnType<typeof getNango>,
    connectionId: string,
    folderId: string
): Promise<ProviderListing> {
    const path = folderId === 'root' ? '' : folderId;

    const response = await nango.proxy({
        providerConfigKey: 'dropbox',
        connectionId,
        method: 'POST',
        endpoint: '/2/files/list_folder',
        data: {
            path,
            limit: MAX_FILES_PER_SYNC,
        },
    });

    const data = response.data as { entries?: any[]; has_more?: boolean };
    const entries = data.entries || [];

    // Filter to files only (not folders)
    const files = entries.filter(entry => entry['.tag'] === 'file');

    const records = files.map(file => {
        // Ensure path starts with '/' as required by Dropbox API
        let filePath = file.path_display || file.path_lower || file.name;
        if (!filePath.startsWith('/')) {
            filePath = `/${filePath}`;
        }

        return {
            id: file.id,
            name: file.name,
            path: filePath,
            mime_type: getMimeTypeFromFilename(file.name),
            size: file.size,
            modified_at: file.client_modified,
            ...(typeof file.sharing_info?.parent_shared_folder_id === 'string'
                ? { parent_shared_folder_id: file.sharing_info.parent_shared_folder_id }
                : {}),
            ...(typeof file.rev === 'string' ? { etag: file.rev } : {}),
        };
    }) as NangoFileRecord[];
    // One list_folder page is read; has_more means the folder holds more entries than this listing.
    return { files: records, complete: data.has_more !== true };
}

/**
 * List Notion pages and databases via Nango listRecords
 */
async function listNotionPages(
    nango: ReturnType<typeof getNango>,
    connectionId: string
): Promise<ProviderListing> {
    try {
        logger.debug('Nango', `Attempting to list Notion pages for connection: ${connectionId}`);

        // Use Nango proxy to fetch pages directly from Notion API
        const response = await nango.proxy({
            providerConfigKey: 'notion',
            connectionId: connectionId,
            method: 'POST',
            endpoint: '/v1/search',
            data: {
                page_size: MAX_FILES_PER_SYNC,
                sort: {
                    direction: 'descending',
                    timestamp: 'last_edited_time',
                },
                filter: {
                    value: 'page',
                    property: 'object',
                },
            },
        });

        logger.debug('Nango', `Notion search response: ${JSON.stringify(response.data).substring(0, 500)}`);

        const data = response.data as { results?: any[]; has_more?: boolean };
        const results = data.results || [];

        if (!results || !Array.isArray(results)) {
            logger.warn('Nango', 'No pages returned from Notion search');
            return { files: [], complete: false };
        }

        logger.info('Nango', `Found ${results.length} Notion pages`);

        // Map Notion pages to NangoFileRecord format
        const pages = results.map(page => ({
            id: page.id,
            name: page.properties?.title?.title?.[0]?.plain_text ||
                page.properties?.Name?.title?.[0]?.plain_text ||
                page.properties?.Name?.rich_text?.[0]?.plain_text ||
                'Untitled',
            mime_type: 'text/plain',
            web_url: page.url,
            modified_at: page.last_edited_time,
        })) as NangoFileRecord[];

        // Recursively fetch child pages for each parent page
        const allPages: NangoFileRecord[] = [...pages];
        let childrenComplete = true;

        for (const page of pages) {
            try {
                const childPages = await fetchNotionChildPages(nango, connectionId, page.id, page.name);
                allPages.push(...childPages);
            } catch (childError) {
                childrenComplete = false;
                logger.warn('Nango', `Failed to fetch children for page ${page.id}`, childError);
            }
        }

        logger.info('Nango', `Total pages including children: ${allPages.length}`);
        return { files: allPages, complete: data.has_more !== true && childrenComplete };
    } catch (error) {
        const axiosError = error as any;
        logger.error('Nango', 'Failed to list Notion pages - Status:', axiosError?.status);
        logger.error('Nango', 'Failed to list Notion pages - Error:', error);
        return { files: [], complete: false };
    }
}

/**
 * Recursively fetch child pages from a Notion page
 */
async function fetchNotionChildPages(
    nango: ReturnType<typeof getNango>,
    connectionId: string,
    parentPageId: string,
    parentPageName: string,
    depth: number = 0
): Promise<NangoFileRecord[]> {
    // Limit recursion depth to prevent infinite loops
    const MAX_DEPTH = 5;
    if (depth >= MAX_DEPTH) {
        logger.debug('Nango', `Max recursion depth reached for page ${parentPageId}`);
        return [];
    }

    try {
        // Use proxy to fetch child pages via Notion API
        const response = await nango.proxy({
            providerConfigKey: 'notion',
            connectionId: connectionId,
            method: 'GET',
            endpoint: `/v1/blocks/${parentPageId}/children`,
            params: {
                page_size: MAX_FILES_PER_SYNC.toString(),
            },
        });

        const data = response.data as { results?: any[] };
        const blocks = data.results || [];

        // Filter for child page blocks
        const childPages: NangoFileRecord[] = [];

        for (const block of blocks) {
            if (block.type === 'child_page') {
                const childPage: NangoFileRecord = {
                    id: block.id,
                    name: block.child_page?.title || 'Untitled',
                    mime_type: 'text/plain',
                    web_url: undefined,
                    modified_at: block.last_edited_time,
                };
                childPages.push(childPage);

                // Recursively fetch grandchildren
                const grandchildren = await fetchNotionChildPages(
                    nango,
                    connectionId,
                    block.id,
                    childPage.name,
                    depth + 1
                );
                childPages.push(...grandchildren);
            }
        }

        if (childPages.length > 0) {
            logger.debug('Nango', `Found ${childPages.length} child pages under "${parentPageName}"`);
        }

        return childPages;
    } catch (error) {
        logger.warn('Nango', `Failed to fetch child pages for ${parentPageId}`, error);
        return [];
    }
}

/**
 * Helper to guess MIME type from filename extension
 */
function getMimeTypeFromFilename(filename: string): string {
    const ext = filename.split('.').pop()?.toLowerCase();
    const mimeTypes: Record<string, string> = {
        pdf: 'application/pdf',
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        txt: 'text/plain',
        md: 'text/markdown',
        html: 'text/html',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };
    return mimeTypes[ext || ''] || 'application/octet-stream';
}

/**
 * Sync documents from a Nango connection into the RAG pipeline
 */
export async function syncDocumentsForConnection(
    connectionId: string,
    provider: string
): Promise<SyncStats> {
    if (isSharePointProvider(provider)) {
        // D-24: with the switch off a SharePoint or OneDrive connection is not synced; no Graph or database call.
        if (!isSharePointEnabled()) {
            logger.debug('Nango', 'SharePoint and OneDrive sync is off');
            return { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };
        }
        const admin = getSupabaseAdmin();
        if (!admin) throw new Error('Supabase admin client not available');
        const { processed, failed, skipped, deleted, failClosed, withdrawn, permissionsRestricted } = await syncSharePointConnection(connectionId, admin, sharePointHooks());
        return { processed, failed, skipped, deleted, failClosed, ...(withdrawn ? { withdrawn } : {}), ...(permissionsRestricted ? { permissionsRestricted } : {}) };
    }
    const nango = getNango();
    const supabaseAdmin = getSupabaseAdmin();

    if (!supabaseAdmin) {
        throw new Error('Supabase admin client not available');
    }

    const stats: SyncStats = { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };

    try {
        // Get the user_id and sync settings from the connection record
        // connection_id is unique, so this is the one row that binds the connection to its owner. The owner is read here and
        // nowhere else: not from the webhook body, the request or Nango metadata. A missing row or a failed lookup stops the sync.
        let { data: connRecord, error: connError } = await supabaseAdmin
            .from('nango_connections')
            .select('id, user_id, provider, deletion_mode, sync_folder_id, sync_folder_name, sync_file_ids, sync_file_names')
            .eq('connection_id', connectionId)
            .single();
        if (connError && (connError as { code?: string }).code === '42703') {
            // Migration 0720 not applied yet: read the columns of before, the unset deletion mode applies.
            ({ data: connRecord, error: connError } = await supabaseAdmin
                .from('nango_connections')
                .select('id, user_id, sync_folder_id, sync_folder_name, sync_file_ids, sync_file_names')
                .eq('connection_id', connectionId)
                .single());
        }

        if (connError || !connRecord || typeof connRecord.user_id !== 'string' || connRecord.user_id === '') {
            throw new Error(`Connection not found: ${connectionId}`);
        }

        const userId = connRecord.user_id;
        if (nangoPipeline() === 'unified') {
            const owner = nangoOwnerScope({ ownerUserId: userId });
            if (!owner.ok) {
                throw new Error(`Connection owner cannot be a tenant (${owner.reason}): ${connectionId}`);
            }
        }
        const folderId = connRecord.sync_folder_id;
        const fileIds = connRecord.sync_file_ids;
        const sourceConnection: SourceConnectionRow = {
            id: String(connRecord.id ?? ''),
            connection_id: connectionId,
            user_id: userId,
            provider: typeof connRecord.provider === 'string' ? connRecord.provider : provider,
            deletion_mode: typeof connRecord.deletion_mode === 'string' ? connRecord.deletion_mode : null,
        };

        // Enhanced debug logging to trace the issue
        logger.debug('Nango', `Connection record: folderId="${folderId}", fileIds=${JSON.stringify(fileIds)}`);
        logger.debug('Nango', `Starting sync for ${provider}, connection: ${connectionId}, folder: ${folderId || 'none'}, files: ${fileIds?.length || 0}`);

        // Use provider-specific sync strategies
        if (provider === 'google-drive') {
            // Check for multi-folder mode (marker + folder IDs in fileIds)
            if (folderId === 'multi-folder-mode' && fileIds && fileIds.length > 0) {
                // Multi-folder mode: sync files from each folder
                logger.debug('Nango', `Syncing ${fileIds.length} Google Drive folders`);
                const combinedStats: SyncStats = { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };
                const allFileIds: string[] = [];
                let listingsComplete = true;

                for (const folderIdItem of fileIds) {
                    try {
                        // Skip orphan deletion for individual folders - we'll do it once at the end
                        const folderStats = await syncGoogleDriveDocuments(connectionId, userId, supabaseAdmin, folderIdItem, true, sourceConnection);
                        combinedStats.processed += folderStats.processed;
                        combinedStats.failed += folderStats.failed;
                        combinedStats.skipped += folderStats.skipped;
                        combinedStats.failClosed += folderStats.failClosed;
                        if (folderStats.withdrawn) combinedStats.withdrawn = (combinedStats.withdrawn ?? 0) + folderStats.withdrawn;
                        // Collect file IDs from this folder
                        if (folderStats.fileIds) {
                            allFileIds.push(...folderStats.fileIds);
                        }
                        if (folderStats.listingComplete === false) listingsComplete = false;
                    } catch (folderError) {
                        logger.error('Nango', `Failed to sync Google Drive folder ${folderIdItem}`, folderError);
                        combinedStats.failed++;
                        listingsComplete = false;
                    }
                }

                // Now do orphan deletion once with ALL file IDs from ALL folders, and only when every folder was listed to the end:
                // the files of a folder that failed or was cut short are not in the set and would be deleted as orphans.
                combinedStats.deleted = await deleteOrphanedDocuments(connectionId, userId, new Set(allFileIds), supabaseAdmin, sourceConnection, listingsComplete);

                logger.debug('Nango', `Multi-folder Google Drive sync complete: ${combinedStats.processed} processed, ${combinedStats.failed} failed, ${combinedStats.skipped} skipped`);
                return combinedStats;
            }

            // Legacy: If file IDs are specified (not folder IDs), sync those specific files
            if (fileIds && fileIds.length > 0 && folderId !== 'multi-folder-mode') {
                return await syncGoogleDriveFilesByIds(connectionId, userId, supabaseAdmin, fileIds);
            }

            // Single folder mode (backwards compatibility)
            return await syncGoogleDriveDocuments(connectionId, userId, supabaseAdmin, folderId, false, sourceConnection);
        }

        // Notion-specific sync
        if (provider === 'notion') {
            const notionRun = permissionRun('notion', connectionId, userId);
            // Check for multi-page top-level mode (marker + file IDs)
            if (folderId === 'top-level-mode' && fileIds && fileIds.length > 0) {
                // Multi-page top-level mode: sync each page with its children
                logger.debug('Nango', `Syncing ${fileIds.length} top-level Notion pages with children`);
                const combinedStats: SyncStats = { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };

                for (const pageId of fileIds) {
                    try {
                        const pageStats = await syncNotionPageWithChildren(connectionId, userId, supabaseAdmin, pageId, notionRun);
                        combinedStats.processed += pageStats.processed;
                        combinedStats.failed += pageStats.failed;
                        combinedStats.skipped += pageStats.skipped;
                        combinedStats.deleted += pageStats.deleted;
                        combinedStats.failClosed += pageStats.failClosed;
                        if (pageStats.withdrawn) combinedStats.withdrawn = (combinedStats.withdrawn ?? 0) + pageStats.withdrawn;
                    } catch (pageError) {
                        logger.error('Nango', `Failed to sync top-level page ${pageId}`, pageError);
                        combinedStats.failed++;
                    }
                }

                logger.debug('Nango', `Multi-page Notion sync complete: ${combinedStats.processed} processed, ${combinedStats.failed} failed, ${combinedStats.skipped} skipped`);
                return combinedStats;
            }

            // Regular subpage mode: sync specific pages without their children
            if (fileIds && fileIds.length > 0) {
                return await syncNotionPagesByIds(connectionId, userId, supabaseAdmin, fileIds, undefined, notionRun);
            }

            // Legacy single top-level page mode (for backwards compatibility)
            if (folderId) {
                return await syncNotionPageWithChildren(connectionId, userId, supabaseAdmin, folderId, notionRun);
            }

            // No selection - return empty stats
            logger.debug('Nango', 'No Notion pages selected for sync');
            return { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };
        }

        // Default: Use Nango's listRecords for other providers
        const providerConfig = PROVIDER_CONFIG[provider as SupportedProvider];
        const fileModel = providerConfig?.fileModel || 'files';

        // Check for multi-folder mode (Dropbox, OneDrive, etc.)
        if (folderId === 'multi-folder-mode' && fileIds && fileIds.length > 0) {
            logger.debug('Nango', `Syncing ${fileIds.length} folders for ${provider}`);

            // Collect all files from all folders first
            const allFiles: NangoFileRecord[] = [];
            const folderOfFile = new Map<string, string>();
            let listingsComplete = true;
            for (const folderPath of fileIds) {
                try {
                    const listed = await fetchFilesForProvider(nango, provider, connectionId, folderPath || 'root');
                    const files = listed.files;
                    if (!listed.complete) listingsComplete = false;
                    logger.debug('Nango', `Found ${files.length} files in folder ${folderPath}`);
                    for (const listed of files) folderOfFile.set(listed.id, folderPath || 'root');
                    allFiles.push(...files);
                } catch (folderError) {
                    logger.error('Nango', `Failed to fetch files from folder ${folderPath} for ${provider}`, folderError);
                    listingsComplete = false;
                }
            }

            logger.debug('Nango', `Total ${allFiles.length} files from ${fileIds.length} folders for ${provider}`);

            // Now process all files using the same logic as single-folder mode
            // (the code below will handle them)
            // We'll use allFiles instead of fetching again
            const combinedStats: SyncStats = { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0 };

            // Build set of current file IDs for deletion detection
            const currentFileIds = new Set(allFiles.map(f => f.id));
            combinedStats.deleted = await deleteOrphanedDocuments(connectionId, userId, currentFileIds, supabaseAdmin, sourceConnection, listingsComplete);

            // Filter to supported file types
            const supportedFiles = allFiles.filter(file => provider === 'notion' || isSupportedFile(file.name));
            logger.debug('Nango', `${supportedFiles.length} files have supported extensions`);

            // Process each file (reusing the same logic pattern)
            const multiRun = permissionRun(provider, connectionId, userId);
            for (const file of supportedFiles) {
                let existingDocumentId: string | null = null;
                let permissionsApplied = false;
                const permissionSource: PermissionSource = { parentSharedFolderId: file.parent_shared_folder_id ?? null };
                try {
                    const { data: existing } = await supabaseAdmin
                        .from('nango_sync_records')
                        .select('id, last_synced_at, metadata, document_id')
                        .eq('user_id', userId)
                        .eq('file_id', file.id)
                        .single();
                    existingDocumentId = typeof existing?.document_id === 'string' ? existing.document_id : null;

                    if (existing?.last_synced_at && file.modified_at) {
                        const lastSync = new Date(existing.last_synced_at);
                        const fileModified = new Date(file.modified_at);
                        if (fileModified <= lastSync) {
                            if (await unchangedRecordWithdrawn(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: existingDocumentId }, combinedStats)) continue;
                            // D-20: the content skip must not skip the sharing.
                            permissionsApplied = true;
                            await syncSourcePermissionsSafely(supabaseAdmin, multiRun, file.id, existingDocumentId, combinedStats, true, permissionSource);
                            await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: existingDocumentId, modifiedAt: file.modified_at, etag: file.etag });
                            combinedStats.skipped++;
                            continue;
                        }
                    }

                    // D-35: an admin-purged file stays withdrawn while it still exists at the source; a failed lookup skips it.
                    if (skipByTombstone(await purgeTombstoneCheck(userId, connectionId)(file.id), combinedStats)) continue;

                    await supabaseAdmin.from('nango_sync_records').upsert({
                        user_id: userId,
                        connection_id: connectionId,
                        provider: provider,
                        file_id: file.id,
                        file_name: file.name,
                        status: 'processing',
                        metadata: { path: file.path, mime_type: file.mime_type, size: file.size, modified_at: file.modified_at },
                        updated_at: new Date().toISOString(),
                    }, { onConflict: 'user_id,file_id' });

                    const fileBuffer = await fetchFileContent(provider, connectionId, file);
                    const documentId = await processDocumentWithMetadata(file.name, fileBuffer, {
                        userId,
                        source: 'nango',
                        sourceProvider: provider,
                        sourceFileId: file.id,
                        sourceConnectionId: connectionId,
                        nangoConnectionId: connectionId,
                        nangoFolderId: folderOfFile.get(file.id),
                        mimeType: file.mime_type,
                        accessKeys: ownerOnlyLabel(userId),
                    });
                    await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: documentId, modifiedAt: file.modified_at, etag: file.etag });
                    permissionsApplied = true;
                    await syncSourcePermissionsForFile(supabaseAdmin, multiRun, file.id, documentId, combinedStats, permissionSource);

                    await supabaseAdmin.from('nango_sync_records').update({
                        document_id: documentId,
                        // The legacy value is not one nango_sync_records.status accepts, so that update never applied; kept
                        // as it was for the legacy pipeline, while the unified pipeline writes the value the table allows.
                        status: nangoPipeline() === 'unified' ? 'completed' : 'synced',
                        last_synced_at: new Date().toISOString(),
                        updated_at: new Date().toISOString(),
                    }).eq('user_id', userId).eq('file_id', file.id);

                    combinedStats.processed++;
                } catch (fileError) {
                    logger.error('Nango', `Failed to sync file ${file.name}`, fileError);
                    if (!permissionsApplied) {
                        await syncSourcePermissionsSafely(supabaseAdmin, multiRun, file.id, existingDocumentId, combinedStats, false, permissionSource);
                    }
                    await supabaseAdmin.from('nango_sync_records').update({
                        status: 'failed',
                        error_message: fileError instanceof Error ? fileError.message : 'Unknown error',
                        updated_at: new Date().toISOString(),
                    }).eq('user_id', userId).eq('file_id', file.id);
                    combinedStats.failed++;
                }
            }

            logger.debug('Nango', `Multi-folder ${provider} sync complete: ${combinedStats.processed} processed, ${combinedStats.failed} failed`);
            return combinedStats;
        }

        // Fetch files - use provider-specific methods instead of listRecords
        // (listRecords requires a configured sync which not all providers have)
        const listing = await fetchFilesForProvider(
            nango,
            provider,
            connectionId,
            folderId || 'root'
        );
        const files = listing.files;
        logger.debug('Nango', `Found ${files.length} files for ${provider}`);

        // Build set of current file IDs for deletion detection
        const currentFileIds = new Set(files.map(f => f.id));

        // Delete documents that no longer exist in the source
        // This handles the case where user deleted files from Dropbox/OneDrive/etc
        stats.deleted = await deleteOrphanedDocuments(
            connectionId,
            userId,
            currentFileIds,
            supabaseAdmin,
            sourceConnection,
            listing.complete
        );

        // Filter to supported file types
        // For Notion, all pages are supported (no extension check needed)
        const supportedFiles = files.filter(file =>
            provider === 'notion' || isSupportedFile(file.name)
        );
        logger.debug('Nango', `${supportedFiles.length} files have supported extensions`);

        const run = permissionRun(provider, connectionId, userId);
        for (const file of supportedFiles) {
            let existingDocumentId: string | null = null;
            let permissionsApplied = false;
            const permissionSource: PermissionSource = { parentSharedFolderId: file.parent_shared_folder_id ?? null };
            try {
                // Check if already synced and not modified
                const { data: existing } = await supabaseAdmin
                    .from('nango_sync_records')
                    .select('id, last_synced_at, metadata, document_id')
                    .eq('user_id', userId)
                    .eq('file_id', file.id)
                    .single();
                existingDocumentId = typeof existing?.document_id === 'string' ? existing.document_id : null;

                if (existing?.last_synced_at && file.modified_at) {
                    const lastSync = new Date(existing.last_synced_at);
                    const fileModified = new Date(file.modified_at);
                    if (fileModified <= lastSync) {
                        if (await unchangedRecordWithdrawn(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: existingDocumentId }, stats)) continue;
                        // D-20: the content skip must not skip the sharing.
                        permissionsApplied = true;
                        await syncSourcePermissionsSafely(supabaseAdmin, run, file.id, existingDocumentId, stats, true, permissionSource);
                        await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: existingDocumentId, modifiedAt: file.modified_at, etag: file.etag });
                        stats.skipped++;
                        continue;
                    }
                }

                // Create/update sync record as processing
                // D-35: an admin-purged file stays withdrawn while it still exists at the source; a failed lookup skips it.
                if (skipByTombstone(await purgeTombstoneCheck(userId, connectionId)(file.id), stats)) continue;

                await supabaseAdmin.from('nango_sync_records').upsert({
                    user_id: userId,
                    connection_id: connectionId,
                    provider: provider,
                    file_id: file.id,
                    file_name: file.name,
                    status: 'processing',
                    metadata: {
                        path: file.path,
                        mime_type: file.mime_type,
                        size: file.size,
                        modified_at: file.modified_at,
                    },
                    updated_at: new Date().toISOString(),
                }, {
                    onConflict: 'user_id,file_id',
                });

                // Download file content via Nango proxy
                const fileBuffer = await fetchFileContent(
                    provider,
                    connectionId,
                    file
                );

                // Process through existing RAG pipeline with source metadata
                const documentId = await processDocumentWithMetadata(file.name, fileBuffer, {
                    userId,
                    source: 'nango',
                    sourceProvider: provider,
                    sourceFileId: file.id,
                    sourceConnectionId: connectionId,
                    nangoConnectionId: connectionId,
                    nangoFolderId: folderId || 'root',
                    mimeType: file.mime_type,
                    accessKeys: ownerOnlyLabel(userId),
                });
                await markSourceSeen(supabaseAdmin, { userId, connectionId, fileId: file.id, documentId: documentId, modifiedAt: file.modified_at, etag: file.etag });
                permissionsApplied = true;
                await syncSourcePermissionsForFile(supabaseAdmin, run, file.id, documentId, stats, permissionSource);

                // Update sync record as completed
                await supabaseAdmin
                    .from('nango_sync_records')
                    .update({
                        document_id: documentId,
                        status: 'completed',
                        last_synced_at: new Date().toISOString(),
                        error_message: null,
                    })
                    .eq('user_id', userId)
                    .eq('file_id', file.id);

                stats.processed++;
                logger.debug('Nango', `Processed: ${file.name}`);

            } catch (fileError) {
                logger.error('Nango', `Failed to process: ${file.name}`, fileError);
                if (!permissionsApplied) await syncSourcePermissionsSafely(supabaseAdmin, run, file.id, existingDocumentId, stats, false, permissionSource);

                await supabaseAdmin
                    .from('nango_sync_records')
                    .update({
                        status: 'failed',
                        error_message: fileError instanceof Error ? fileError.message : 'Unknown error',
                    })
                    .eq('user_id', userId)
                    .eq('file_id', file.id);

                stats.failed++;
            }
        }

        logger.debug('Nango', `Sync complete: ${stats.processed} processed, ${stats.failed} failed, ${stats.skipped} skipped`);
        return stats;

    } catch (error) {
        logger.error('Nango', 'Sync failed', error);
        throw error;
    }
}

/**
 * Trigger a sync for all connections of a user
 */
export async function syncAllUserConnections(userId: string): Promise<SyncStats[]> {
    const supabaseAdmin = getSupabaseAdmin();

    if (!supabaseAdmin) {
        throw new Error('Supabase admin client not available');
    }

    const { data: connections } = await supabaseAdmin
        .from('nango_connections')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'connected');

    const results: SyncStats[] = [];

    for (const conn of connections || []) {
        try {
            const stats = await syncDocumentsForConnection(
                conn.connection_id,
                conn.provider
            );
            results.push(stats);
        } catch (error) {
            logger.error('Nango', `Sync failed for ${conn.provider}`, error);
            results.push({ processed: 0, failed: 1, skipped: 0, deleted: 0, failClosed: 0 });
        }
    }

    return results;
}

/** A connection row with the selection the listing follows (nango_connections). */
export interface ListableConnectionRow extends SourceConnectionRow {
    sync_folder_id?: string | null;
    sync_file_ids?: string[] | null;
    /** SharePoint / OneDrive: the stored selection (metadata.source_scope); read from the row when absent. */
    metadata?: unknown;
}

/**
 * The full listing of what a connection selects, for the scheduled source reconcile (plan 06.3-11, D-31). Uses the
 * listing code of the sync and ingests nothing. `complete` is false when any listing was cut short or failed, and for a
 * selection whose sync never removes (named Google Drive files, Notion page selections).
 */
export async function listConnectionFiles(connection: ListableConnectionRow): Promise<{ fileIds: string[]; complete: boolean }> {
    const folderId = connection.sync_folder_id ?? null;
    const selected = connection.sync_file_ids ?? null;
    const fileIds: string[] = [];
    let complete = true;
    if (isSharePointProvider(connection.provider)) {
        if (!isSharePointEnabled()) return { fileIds: [], complete: false };
        return listSharePointFiles(connection, getSupabaseAdmin());
    }
    try {
        if (connection.provider === 'google-drive') {
            const folders = folderId === 'multi-folder-mode' && selected && selected.length > 0
                ? selected
                : selected && selected.length > 0
                    ? null
                    : folderId
                        ? [folderId]
                        : null;
            if (folders === null) return { fileIds: [], complete: false };
            for (const folder of folders) {
                try {
                    const listing = await fetchGoogleDriveFiles(connection.connection_id, folder);
                    fileIds.push(...listing.files.map((file) => file.id));
                    if (!listing.complete) complete = false;
                } catch (error) {
                    logger.error('Nango', 'Failed to list a Google Drive folder for reconcile', { connectionId: connection.id, error: error instanceof Error ? error.name : 'unknown' });
                    complete = false;
                }
            }
            return { fileIds: Array.from(new Set(fileIds)), complete };
        }

        const nango = getNango();
        if (connection.provider === 'notion') {
            const listing = await listNotionPages(nango, connection.connection_id);
            return { fileIds: Array.from(new Set(listing.files.map((file) => file.id))), complete: listing.complete };
        }

        const folders = folderId === 'multi-folder-mode' && selected && selected.length > 0 ? selected : [folderId || 'root'];
        for (const folder of folders) {
            try {
                const listing = await fetchFilesForProvider(nango, connection.provider, connection.connection_id, folder || 'root');
                fileIds.push(...listing.files.map((file) => file.id));
                if (!listing.complete) complete = false;
            } catch (error) {
                logger.error('Nango', `Failed to list a ${connection.provider} folder for reconcile`, { connectionId: connection.id, error: error instanceof Error ? error.name : 'unknown' });
                complete = false;
            }
        }
        return { fileIds: Array.from(new Set(fileIds)), complete };
    } catch (error) {
        logger.error('Nango', 'Connection listing failed', { connectionId: connection.id, error: error instanceof Error ? error.name : 'unknown' });
        return { fileIds: Array.from(new Set(fileIds)), complete: false };
    }
}

/**
 * The guarded listing removal for the scheduled reconcile (plan 06.3-11): the mass-delete pause, then the one deletion
 * entry point. The caller states whether its listing was complete; anything but `complete: true` removes nothing and
 * records an incomplete run (06.3-SECURITY W2). Returns the removed count.
 */
export async function removeOrphans(
    connection: SourceConnectionRow,
    currentFileIds: Iterable<string>,
    origin: 'sync' | 'scheduled',
    options: { complete: boolean; admin?: SupabaseAdmin; outcome?: { paused: boolean } }
): Promise<number> {
    const supabaseAdmin = options?.admin ?? getSupabaseAdmin();
    const listingComplete = options?.complete === true;
    return deleteOrphanedDocuments(connection.connection_id, connection.user_id, new Set(currentFileIds), supabaseAdmin, connection, listingComplete, {
        origin,
        ...(options?.outcome ? { outcome: options.outcome } : {}),
    });
}
