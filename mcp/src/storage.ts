import { copyFile, readFile, rename, rm, writeFile } from 'node:fs/promises';
import {
  findSyncGist,
  getSyncGist,
  GistSyncError,
  SYNC_GIST_FILENAME,
  upsertSyncGist,
} from '../../src/lib/github-api.ts';
import type { ServerConfig } from './config.ts';
import { githubSignal, isTimeoutError } from './http.ts';
import type {
  BackupPayload,
  BookmarkedItem,
  BookmarkType,
  CollectionFolder,
  DataSourceInfo,
  LoadedBackup,
  SavedCommand,
  SearchDimension,
} from './types.ts';

export class DataSourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DataSourceError';
  }
}

const VALID_DIMENSIONS: readonly SearchDimension[] = ['repositories', 'issues', 'users'];
const VALID_BOOKMARK_TYPES: readonly BookmarkType[] = ['repo', 'issue', 'user'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeFolders(value: unknown): CollectionFolder[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .filter((f) => typeof f.id === 'string' && typeof f.name === 'string')
    .map((f) => ({
      id: f.id as string,
      name: f.name as string,
      createdAt: typeof f.createdAt === 'number' ? f.createdAt : 0,
    }));
}

/**
 * Tolerant read-only parser for OctoPrism backup payloads.
 * Mirrors validateBackupPayload in src/store/useWorkbenchStore.ts, but drops malformed
 * entries instead of rejecting the whole file so an Agent can still read valid data.
 */
export function normalizeBackupPayload(raw: unknown): BackupPayload {
  if (!isRecord(raw)) {
    throw new DataSourceError('个人数据不是有效的 JSON 对象。');
  }
  if (raw.version !== 1 && raw.schemaVersion !== 1) {
    throw new DataSourceError('不支持的备份 schema 版本（需要 version: 1）。');
  }
  if (!Array.isArray(raw.savedCommands) || !Array.isArray(raw.bookmarks)) {
    throw new DataSourceError('备份数据缺少 savedCommands 或 bookmarks 数组。');
  }

  const savedCommands: SavedCommand[] = raw.savedCommands
    .filter(isRecord)
    .filter(
      (c) =>
        typeof c.id === 'string' &&
        typeof c.title === 'string' &&
        typeof c.query === 'string' &&
        VALID_DIMENSIONS.includes(c.dimension as SearchDimension),
    )
    .map((c) => ({
      id: c.id as string,
      title: c.title as string,
      dimension: c.dimension as SearchDimension,
      query: c.query as string,
      sort: typeof c.sort === 'string' && c.sort ? c.sort : 'best-match',
      order: c.order === 'asc' ? 'asc' : 'desc',
      folderId: typeof c.folderId === 'string' ? c.folderId : null,
      createdAt: typeof c.createdAt === 'number' ? c.createdAt : 0,
      lastSeenIds: Array.isArray(c.lastSeenIds)
        ? c.lastSeenIds.filter((id): id is string => typeof id === 'string')
        : undefined,
      lastCheckedAt: typeof c.lastCheckedAt === 'number' ? c.lastCheckedAt : undefined,
      lastNewCount: typeof c.lastNewCount === 'number' ? c.lastNewCount : undefined,
    }));

  const bookmarks: BookmarkedItem[] = raw.bookmarks
    .filter(isRecord)
    .filter(
      (b) =>
        typeof b.id === 'string' &&
        typeof b.title === 'string' &&
        typeof b.url === 'string' &&
        VALID_BOOKMARK_TYPES.includes(b.type as BookmarkType),
    )
    .map((b) => ({
      id: b.id as string,
      type: b.type as BookmarkType,
      title: b.title as string,
      subtitle: typeof b.subtitle === 'string' ? b.subtitle : '',
      url: b.url as string,
      avatarUrl: typeof b.avatarUrl === 'string' ? b.avatarUrl : undefined,
      language: typeof b.language === 'string' || b.language === null ? b.language : undefined,
      stars: typeof b.stars === 'number' ? b.stars : undefined,
      folderId: typeof b.folderId === 'string' ? b.folderId : null,
      note: typeof b.note === 'string' ? b.note : '',
      tags: Array.isArray(b.tags)
        ? b.tags.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
        : [],
      savedAt: typeof b.savedAt === 'number' ? b.savedAt : 0,
    }));

  return {
    schemaVersion: 1,
    version: 1,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
    commandFolders: normalizeFolders(raw.commandFolders),
    savedCommands,
    bookmarkFolders: normalizeFolders(raw.bookmarkFolders),
    bookmarks,
    hiddenPresetIds: Array.isArray(raw.hiddenPresetIds)
      ? raw.hiddenPresetIds.filter((id): id is string => typeof id === 'string')
      : [],
    presetOverrides: isRecord(raw.presetOverrides) ? raw.presetOverrides : {},
  };
}

function describeGistError(err: GistSyncError, config: ServerConfig): string {
  switch (err.code) {
    case 'GIST_AUTH_FAILED':
      return 'GITHUB_TOKEN 无效或已过期';
    case 'GIST_PERMISSION_DENIED':
      return 'GITHUB_TOKEN 缺少 Gists 权限（Fine-grained token 需开启 Account permissions → Gists: Read and write）';
    case 'GIST_NOT_FOUND':
      return `OCTOPRISM_GIST_ID=${config.gistId || '(empty)'} 对应的 Gist 不存在`;
    case 'GIST_INVALID_DATA':
      return `同步 Gist 中缺少 ${SYNC_GIST_FILENAME}`;
    default:
      return `GitHub Gist API 错误（${err.status}）：${err.message}`;
  }
}

async function loadFromGist(config: ServerConfig): Promise<LoadedBackup | null> {
  let gistId = config.gistId;
  if (!gistId) {
    const found = await findSyncGist(config.token, githubSignal());
    if (!found) return null;
    gistId = found.id;
  }

  const gist = await getSyncGist(config.token, gistId, githubSignal());
  let parsed: unknown;
  try {
    parsed = JSON.parse(gist.content);
  } catch {
    throw new DataSourceError(
      `同步 Gist（${gist.id}）中的 ${SYNC_GIST_FILENAME} 不是有效的 JSON。`,
    );
  }

  return {
    source: {
      kind: 'gist',
      location: `gist:${gist.id}`,
      gistId: gist.id,
      updatedAt: gist.updated_at,
    },
    payload: normalizeBackupPayload(parsed),
  };
}

async function loadFromLocalFile(filePath: string): Promise<LoadedBackup> {
  let text: string;
  try {
    text = await readFile(filePath, 'utf-8');
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      throw new DataSourceError(`找不到本地备份文件：${filePath}`);
    }
    throw new DataSourceError(
      `读取本地备份失败（${filePath}）：${err instanceof Error ? err.message : String(err)}`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new DataSourceError(`本地备份文件不是有效的 JSON：${filePath}`);
  }

  return {
    source: { kind: 'local', location: filePath },
    payload: normalizeBackupPayload(parsed),
  };
}

/**
 * Resolves personal data with priority:
 * 1. Private sync Gist (when GITHUB_TOKEN is configured and a sync gist exists)
 * 2. Local backup JSON (OCTOPRISM_BACKUP_PATH) — also the offline fallback when Gist is unavailable
 */
export async function loadBackup(config: ServerConfig): Promise<LoadedBackup> {
  if (!config.token && !config.backupPath) {
    throw new DataSourceError(
      '未配置个人数据源：请设置 GITHUB_TOKEN（含 Gists 读取权限）或 OCTOPRISM_BACKUP_PATH 指向从网页端导出的备份 JSON。',
    );
  }

  let gistError: string | null = null;

  if (config.token) {
    try {
      const fromGist = await loadFromGist(config);
      if (fromGist) return fromGist;
      gistError = '当前 GITHUB_TOKEN 下没有找到 OctoPrism 同步 Gist';
    } catch (err) {
      // Corrupt gist content should surface instead of silently reading stale local data.
      if (err instanceof DataSourceError) throw err;
      if (err instanceof GistSyncError) {
        gistError = describeGistError(err, config);
      } else if (isTimeoutError(err)) {
        gistError = '请求 GitHub 超时';
      } else {
        gistError = err instanceof Error ? err.message : String(err);
      }
    }
  }

  if (config.backupPath) {
    return loadFromLocalFile(config.backupPath);
  }

  throw new DataSourceError(
    `无法读取个人数据：${gistError ?? '未找到同步 Gist'}。可设置 OCTOPRISM_BACKUP_PATH 作为离线兜底。`,
  );
}

function describeGistWriteError(err: GistSyncError): string {
  switch (err.code) {
    case 'GIST_AUTH_FAILED':
      return 'GITHUB_TOKEN 无效或已过期，无法写回同步 Gist';
    case 'GIST_PERMISSION_DENIED':
      return 'GITHUB_TOKEN 缺少 Gists 写入权限（Fine-grained token 需开启 Account permissions → Gists: Read and write）';
    case 'GIST_NOT_FOUND':
      return '目标同步 Gist 不存在（可能已在 GitHub 上删除）';
    default:
      return `写入同步 Gist 失败（${err.status}）：${err.message}`;
  }
}

/**
 * Persists a mutated backup payload back to the same source it was loaded from:
 * - gist: PATCH the existing sync gist (never creates a new gist; never writes the token)
 * - local: atomic write (temp file + rename) after saving a `<file>.bak` copy of the previous version
 *
 * Note: this is a read-modify-write of the whole payload. Concurrent edits from the web app
 * (auto-sync push) can overwrite each other; avoid editing in both places at the same moment.
 */
export async function persistBackup(
  config: ServerConfig,
  loaded: LoadedBackup,
  payload: BackupPayload,
): Promise<DataSourceInfo> {
  const next: BackupPayload = {
    ...payload,
    schemaVersion: 1,
    version: 1,
    exportedAt: new Date().toISOString(),
  };
  const serialized = JSON.stringify(next, null, 2);

  if (loaded.source.kind === 'gist') {
    const gistId = loaded.source.gistId;
    if (!config.token || !gistId) {
      throw new DataSourceError('缺少 GITHUB_TOKEN 或 Gist id，无法写回云端同步数据。');
    }
    try {
      const meta = await upsertSyncGist(config.token, serialized, gistId, githubSignal());
      return {
        kind: 'gist',
        location: `gist:${meta.id}`,
        gistId: meta.id,
        updatedAt: meta.updated_at,
      };
    } catch (err) {
      if (err instanceof GistSyncError) {
        throw new DataSourceError(describeGistWriteError(err));
      }
      throw err;
    }
  }

  const filePath = loaded.source.location;
  const backupPath = `${filePath}.bak`;
  try {
    await copyFile(filePath, backupPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') {
      throw new DataSourceError(
        `写入前备份本地文件失败（${backupPath}）：${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  try {
    await writeFile(tempPath, serialized, 'utf-8');
    await rename(tempPath, filePath);
  } catch (err) {
    await rm(tempPath, { force: true }).catch(() => undefined);
    throw new DataSourceError(
      `写入本地备份失败（${filePath}）：${err instanceof Error ? err.message : String(err)}`,
    );
  }

  return { kind: 'local', location: filePath };
}
