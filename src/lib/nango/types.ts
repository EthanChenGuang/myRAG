/**
 * Nango Integration Types
 * Type definitions for document connector integrations
 */

/**
 * Supported document storage providers
 */
/**
 * Supported document storage providers
 */
export type SupportedProvider =
  | 'google-drive'
  | 'notion'
  | 'dropbox'
  | 'box'
  | 'confluence'
  | 'sharepoint-online'
  | 'one-drive';

function integrationIdFromEnv(configured: string | undefined, providerId: string): string {
  const trimmed = (configured || '').trim();
  return trimmed || providerId;
}

/**
 * Provider display configuration
 * fileModel: The Nango sync model name for listing records
 * See: https://docs.nango.dev/integrations
 */
export const PROVIDER_CONFIG: Record<SupportedProvider, {
  displayName: string;
  icon: string;
  description: string;
  fileModel: string;
  syncName?: string;
  integrationId: string;
}> = {
  'google-drive': {
    displayName: 'Google Drive',
    icon: '/connectors/google-drive.svg',
    description: 'Connect your Google Drive to import documents',
    fileModel: 'documents', // Nango's Google Drive uses 'documents' model
    syncName: 'documents',
    integrationId: 'google-drive',
  },
  'notion': {
    displayName: 'Notion',
    icon: '/connectors/notion-svgrepo-com.svg',
    description: 'Import pages from your Notion workspace',
    fileModel: 'pages',
    integrationId: 'notion',
  },
  'dropbox': {
    displayName: 'Dropbox',
    icon: '/connectors/dropbox.svg',
    description: 'Sync documents from Dropbox',
    fileModel: 'files',
    integrationId: 'dropbox',
  },
  'box': {
    displayName: 'Box',
    icon: '/icons/connectors/box.svg',
    description: 'Import files from Box',
    fileModel: 'files',
    integrationId: 'box',
  },
  'confluence': {
    displayName: 'Confluence',
    icon: '/icons/connectors/confluence.svg',
    description: 'Sync Confluence pages and spaces',
    fileModel: 'pages',
    integrationId: 'confluence',
  },
  'sharepoint-online': {
    displayName: 'SharePoint Online',
    icon: '/icons/connectors/default.svg',
    description: 'Sync documents from SharePoint Online sites and libraries',
    fileModel: 'files',
    integrationId: integrationIdFromEnv(typeof process !== 'undefined' ? process.env.NANGO_SHAREPOINT_INTEGRATION_KEY : undefined, 'sharepoint-online'),
  },
  'one-drive': {
    displayName: 'OneDrive for Business',
    icon: '/icons/connectors/onedrive.svg',
    description: 'Sync documents from OneDrive for Business',
    fileModel: 'files',
    integrationId: integrationIdFromEnv(typeof process !== 'undefined' ? process.env.NANGO_ONEDRIVE_INTEGRATION_KEY : undefined, 'one-drive'),
  },
};

/**
 * Nango connection record from our database
 */
export interface NangoConnectionRecord {
  id: string;
  user_id: string;
  connection_id: string;
  provider: SupportedProvider;
  status: 'pending' | 'connected' | 'error' | 'disconnected';
  connected_at: string | null;
  last_sync_at: string | null;
  sync_enabled: boolean;
  sync_folder_id: string | null;
  sync_folder_name: string | null;
  sync_folder_path: string | null;
  sync_file_ids: string[] | null;
  sync_file_names: string[] | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

/**
 * Nango sync record for tracking individual files
 */
export interface NangoSyncRecord {
  id: string;
  user_id: string;
  connection_id: string;
  provider: SupportedProvider;
  file_id: string;
  file_name: string;
  document_id: string | null;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'disconnected';
  last_synced_at: string | null;
  error_message: string | null;
  metadata: {
    path?: string;
    mime_type?: string;
    size?: number;
    modified_at?: string;
  };
  created_at: string;
  updated_at: string;
}

/**
 * Nango webhook payload types
 */
export type NangoWebhookType =
  | 'sync'
  | 'auth'
  | 'sync.success'
  | 'sync.error'
  | 'auth.token_expired'
  | 'forward';

export interface NangoWebhookPayload {
  type: NangoWebhookType;
  connectionId: string;
  providerConfigKey: string;
  syncName?: string;
  model?: string;
  modifiedAfter?: string;
  responseResults?: {
    added: number;
    updated: number;
    deleted: number;
  };
  error?: {
    message?: string;
    type: string;
    description?: string;
  };
  /** Current payloads (type 'sync' and 'auth'): whether the run or the auth operation succeeded. */
  success?: boolean;
  /** Current sync payloads: `from === null` marks a full sync (D-33). */
  checkpoints?: { from: string | null; to: string | null };
  /** Auth payloads: creation, override, refresh or deletion. */
  operation?: string;
  startedAt?: string;
  failedAt?: string;
}

/**
 * File record from Nango sync
 */
export interface NangoFileRecord {
  id: string;
  name: string;
  path?: string;
  mime_type?: string;
  size?: number;
  modified_at?: string;
  parent_id?: string;
  web_url?: string;
  /** Dropbox: the shared folder that holds the file (files/list_folder sharing_info.parent_shared_folder_id). */
  parent_shared_folder_id?: string;
  /** A provider revision tag when the listing reports one (Dropbox `rev`), stored as documents.source_etag (D-07). */
  etag?: string;
  /** SharePoint Online / OneDrive for Business: the drive that holds the item (Graph item ids are looked up per drive). */
  drive_id?: string;
}

/**
 * Sync statistics returned after processing
 */
export interface SyncStats {
  processed: number;
  failed: number;
  skipped: number;
  deleted: number;
  /** Documents this sync left with the fallback audience (owner and admins) because their source sharing was unmappable or unreadable. */
  failClosed: number;
  /** Files an admin purged that still exist at the source; skipped, never re-ingested (D-35). */
  withdrawn?: number;
  /** SharePoint / OneDrive: documents left to their owner because the permission list was a non-owner's partial view (D-23). */
  permissionsRestricted?: number;
}

/**
 * Connection with validity status
 */
export interface NangoConnectionWithValidity extends NangoConnectionRecord {
  is_valid: boolean;
}
