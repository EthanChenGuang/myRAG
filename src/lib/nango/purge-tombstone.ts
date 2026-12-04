import { logger } from '@/lib/logger';
import type { getSupabaseAdmin } from '@/lib/supabase';
import { isPurgeTombstoned, nangoOwnerScope } from '@/lib/rag';
import type { SyncStats } from './types';

/** clear: ingest; withdrawn: an admin purged this file (D-35); unknown: the lookup failed, skip for this sync (fail closed). */
export type TombstoneVerdict = 'clear' | 'withdrawn' | 'unknown';

const TOMBSTONE_TIMEOUT_MS = 10_000;

/**
 * The admin-purge tombstone check before a connector file is ingested (D-35). The tenant is the connection owner's
 * (nangoOwnerScope), resolved once per sync; the source key is the provider file id as documents.source_file_id
 * stores it, inside the Nango connection id. Source-sync purges leave no tombstone, so a restored file comes back.
 */
export function purgeTombstoneCheck(userId: string, connectionId: string): (fileId: string) => Promise<TombstoneVerdict> {
    const owner = nangoOwnerScope({ ownerUserId: userId });
    return async (fileId: string) => {
        if (!owner.ok) {
            logger.error('Nango', 'Tombstone check failed: owner scope refused', { connectionId });
            return 'unknown';
        }
        try {
            const answer = await isPurgeTombstoned(owner.scope, connectionId, fileId, { signal: AbortSignal.timeout(TOMBSTONE_TIMEOUT_MS) });
            if (answer.ok) return answer.tombstoned ? 'withdrawn' : 'clear';
            logger.error('Nango', 'Tombstone check failed', { connectionId, reason: answer.reason });
        } catch (error) {
            logger.error('Nango', 'Tombstone check failed', { connectionId, error: error instanceof Error ? error.name : 'unknown' });
        }
        return 'unknown';
    };
}

/** Counts a skipped file: withdrawn files go to `withdrawn`, failed lookups to `skipped`. True when the file must not be ingested. */
export function skipByTombstone(verdict: TombstoneVerdict, stats: SyncStats): boolean {
    if (verdict === 'clear') return false;
    if (verdict === 'withdrawn') stats.withdrawn = (stats.withdrawn ?? 0) + 1;
    else stats.skipped++;
    return true;
}

type SupabaseAdmin = NonNullable<ReturnType<typeof getSupabaseAdmin>>;

export interface UnchangedRecordInput {
    userId: string;
    connectionId: string;
    fileId: string;
    documentId: string | null;
}

async function documentExists(admin: SupabaseAdmin, documentId: string | null): Promise<boolean | null> {
    if (!documentId) return false;
    try {
        const { data, error } = await admin.from('documents').select('id').eq('id', documentId).limit(1);
        if (error) return null;
        return Array.isArray(data) && data.length > 0;
    } catch {
        return null;
    }
}

/**
 * The unchanged-file skip trusts the sync record. An admin purge deletes the record and the document, so a record whose
 * document is gone may have been restored outside the purge (D-06.3-21): before skipping it, the tombstone is checked.
 * True when the file must not be skipped as unchanged: withdrawn (the stale record is removed) or the lookup failed.
 * False keeps the skip: the document exists, its existence is unknown, or no admin purge withdrew the file.
 */
export async function unchangedRecordWithdrawn(admin: SupabaseAdmin, input: UnchangedRecordInput, stats: SyncStats): Promise<boolean> {
    if ((await documentExists(admin, input.documentId)) !== false) return false;
    const verdict = await purgeTombstoneCheck(input.userId, input.connectionId)(input.fileId);
    if (verdict === 'clear') return false;
    if (verdict === 'withdrawn') {
        const { error } = await admin
            .from('nango_sync_records')
            .delete()
            .eq('user_id', input.userId)
            .eq('connection_id', input.connectionId)
            .eq('file_id', input.fileId);
        if (error) logger.warn('Nango', 'Stale sync record of a withdrawn file not removed', { connectionId: input.connectionId });
    }
    return skipByTombstone(verdict, stats);
}
