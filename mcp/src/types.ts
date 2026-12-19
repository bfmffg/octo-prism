/**
 * Mirror of the OctoPrism backup payload schema.
 * Source of truth: src/store/useWorkbenchStore.ts (OctoPrismBackupPayload + validateBackupPayload).
 * Kept local so the MCP package has no browser / zustand dependency.
 */

import type { SearchDimension } from '../../src/lib/github-api.ts';

export type { SearchDimension };

export type BookmarkType = 'repo' | 'issue' | 'user';

export interface CollectionFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface SavedCommand {
  id: string;
  title: string;
  dimension: SearchDimension;
  query: string;
  sort: string;
  order: 'desc' | 'asc';
  folderId?: string | null;
  createdAt: number;
  lastSeenIds?: string[];
  lastCheckedAt?: number;
  lastNewCount?: number;
}

export interface BookmarkedItem {
  id: string;
  type: BookmarkType;
  title: string;
  subtitle: string;
  url: string;
  avatarUrl?: string;
  language?: string | null;
  stars?: number;
  folderId?: string | null;
  note?: string;
  tags?: string[];
  savedAt: number;
}

export interface BackupPayload {
  schemaVersion?: 1;
  version: 1;
  exportedAt: string;
  commandFolders: CollectionFolder[];
  savedCommands: SavedCommand[];
  bookmarkFolders: CollectionFolder[];
  bookmarks: BookmarkedItem[];
  hiddenPresetIds?: string[];
  presetOverrides?: Record<string, unknown>;
}

export interface DataSourceInfo {
  kind: 'gist' | 'local';
  location: string;
  /** Present when kind === 'gist'; used to PATCH the same sync gist on write-back. */
  gistId?: string;
  updatedAt?: string;
}

export interface LoadedBackup {
  source: DataSourceInfo;
  payload: BackupPayload;
}
