import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  clearAiApiKeyStorage,
  loadAiApiKey,
  loadAiConfig,
  saveAiApiKey,
  saveAiConfig,
} from '@/lib/ai-client';
import {
  findSyncGist,
  getSyncGist,
  GistSyncError,
  upsertSyncGist,
  type GistSyncErrorCode,
  type GitHubAuthenticatedUser,
  type GitHubRepoItem,
  type RateLimitInfo,
  type SearchDimension,
} from '@/lib/github-api';
import {
  getDefaultPreset,
  PRESET_SCENARIOS,
  type PresetScenario,
} from '@/features/presets/presets';

export type AppTheme = 'dark' | 'light';
export type AppLanguage = 'zh-CN' | 'en-US';
export type WorkbenchView = 'search' | 'saved' | 'bookmarks';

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
  type: 'repo' | 'issue' | 'user';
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

export interface PresetOverride {
  title?: string;
  query?: string;
  tab?: SearchDimension;
  sort?: string;
}

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';

export interface OctoPrismBackupPayload {
  schemaVersion?: 1;
  version: 1;
  exportedAt: string;
  commandFolders: CollectionFolder[];
  savedCommands: SavedCommand[];
  bookmarkFolders: CollectionFolder[];
  bookmarks: BookmarkedItem[];
  hiddenPresetIds?: string[];
  presetOverrides?: Record<string, PresetOverride>;
}

export interface ImportResultSummary {
  commandsAdded: number;
  bookmarksAdded: number;
  foldersAdded: number;
}

interface WorkbenchState {
  // Persisted settings & collections
  theme: AppTheme;
  language: AppLanguage;
  githubToken: string;
  githubUser: GitHubAuthenticatedUser | null;
  sidebarCollapsed: boolean;
  commandFolders: CollectionFolder[];
  savedCommands: SavedCommand[];
  bookmarkFolders: CollectionFolder[];
  bookmarks: BookmarkedItem[];
  hiddenPresetIds: string[];
  presetOverrides: Record<string, PresetOverride>;
  lastBackupAt: number | null;
  syncGistId: string | null;
  autoSyncEnabled: boolean;
  lastSyncedAt: number | null;
  /** Remote Gist `updated_at` (epoch ms) of the last successful push/pull, used to detect newer remote data without clock-skew issues. */
  lastSyncedRemoteAt: number | null;

  // Active workbench session state (non-persisted)
  activeView: WorkbenchView;
  activePresetId: string | null;
  activeCommandId: string | null;
  newRadarIds: string[];
  compareRepos: GitHubRepoItem[];
  compareDrawerOpen: boolean;
  dimension: SearchDimension;
  query: string;
  executedQuery: string;
  sort: string;
  order: 'desc' | 'asc';
  page: number;
  rateLimit: RateLimitInfo | null;
  tokenInvalid: boolean;
  settingsOpen: boolean;
  settingsFocusSection: 'general' | 'github' | 'ai';
  commandPaletteOpen: boolean;

  // BYOK AI runtime state (strictly isolated in octoprism_ai_* storage; NEVER synced to Gist or exported in backups)
  aiBaseUrl: string;
  aiModel: string;
  aiRememberKey: boolean;
  aiApiKey: string;
  syncStatus: SyncStatus;
  syncError: GistSyncErrorCode | null;
  cloudBackupDetected: boolean;
  lastLocalMutationAt: number;

  // Core actions
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
  setLanguage: (language: AppLanguage) => void;
  toggleLanguage: () => void;
  setGithubToken: (token: string) => void;
  setGithubAuth: (token: string, user: GitHubAuthenticatedUser | null) => void;
  clearGithubAuth: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setActiveView: (view: WorkbenchView) => void;
  setDimension: (dimension: SearchDimension) => void;
  setQuery: (query: string) => void;
  executeQuery: (overrideQuery?: string) => void;
  setSort: (sort: string, order?: 'desc' | 'asc') => void;
  setPage: (page: number) => void;
  applyPreset: (preset: PresetScenario) => void;
  updateDefaultPreset: (id: string, patch: PresetOverride) => void;
  hideDefaultPreset: (id: string) => void;
  resetDefaultPresets: () => void;
  setRateLimit: (info: RateLimitInfo) => void;
  setTokenInvalid: (invalid: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  openSettingsToGitHub: () => void;
  openSettingsToAi: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setAiSettings: (settings: {
    baseUrl: string;
    model: string;
    apiKey: string;
    rememberKey: boolean;
  }) => void;
  clearAiApiKey: () => void;

  // Saved commands & command folders
  createCommandFolder: (name: string) => CollectionFolder | null;
  renameCommandFolder: (id: string, name: string) => void;
  deleteCommandFolder: (id: string) => void;
  saveCommand: (title: string, folderId?: string | null) => void;
  updateSavedCommand: (
    id: string,
    patch: Partial<Pick<SavedCommand, 'title' | 'query' | 'dimension' | 'folderId'>>,
  ) => void;
  deleteSavedCommand: (id: string) => void;
  loadSavedCommand: (cmd: SavedCommand) => void;
  recordCommandSnapshot: (commandId: string, itemIds: string[]) => void;
  applySharedSearch: (payload: {
    dimension: SearchDimension;
    query: string;
    sort?: string;
    order?: 'asc' | 'desc';
  }) => void;

  // Multi-repo comparison drawer (session-only)
  toggleCompareRepo: (repo: GitHubRepoItem) => void;
  removeCompareRepo: (repoId: number) => void;
  clearCompareRepos: () => void;
  setCompareDrawerOpen: (open: boolean) => void;

  // Bookmarks & bookmark folders
  createBookmarkFolder: (name: string) => CollectionFolder | null;
  renameBookmarkFolder: (id: string, name: string) => void;
  deleteBookmarkFolder: (id: string) => void;
  toggleBookmark: (item: Omit<BookmarkedItem, 'savedAt'>) => void;
  upsertBookmark: (item: Omit<BookmarkedItem, 'savedAt'>) => void;
  importBookmarkedRepos: (
    items: Array<Omit<BookmarkedItem, 'savedAt'> & { suggestedFolderName?: string }>,
  ) => number;
  updateBookmark: (
    id: string,
    patch: Partial<Pick<BookmarkedItem, 'folderId' | 'note' | 'tags'>>,
  ) => void;
  removeBookmark: (id: string) => void;

  // Backup export & import (strictly excludes githubToken & githubUser)
  exportBackupData: () => OctoPrismBackupPayload;
  importBackupData: (payload: OctoPrismBackupPayload) => ImportResultSummary;
  markBackupExported: () => void;

  // Cloud Sync (GitHub Private Gist)
  setAutoSyncEnabled: (enabled: boolean) => void;
  discoverCloudSyncGist: () => Promise<boolean>;
  pushToCloudSync: () => Promise<boolean>;
  pullFromCloudSync: () => Promise<boolean>;
  autoPullFromCloudSync: () => Promise<boolean>;
  clearSyncFeedback: () => void;
}

const DEFAULT_PRESET = getDefaultPreset();
const INITIAL_QUERY = DEFAULT_PRESET.buildQuery();
const INITIAL_AI_CONFIG = loadAiConfig();
const INITIAL_AI_APIKEY = loadAiApiKey();

const VALID_DIMENSIONS: readonly SearchDimension[] = [
  'repositories',
  'issues',
  'users',
];

function normalizeDimension(dim: unknown): SearchDimension {
  if (typeof dim === 'string' && (VALID_DIMENSIONS as readonly string[]).includes(dim)) {
    return dim as SearchDimension;
  }
  return 'repositories';
}

const DEFAULT_QUERY_BY_DIMENSION: Record<
  SearchDimension,
  { query: string; sort: string; order: 'desc' | 'asc' }
> = {
  repositories: {
    query: INITIAL_QUERY,
    sort: 'stars',
    order: 'desc',
  },
  issues: {
    query: 'is:issue is:open label:"good first issue" -linked:pr no:assignee',
    sort: 'created',
    order: 'desc',
  },
  users: {
    query: 'type:user followers:>500 repos:>20',
    sort: 'followers',
    order: 'desc',
  },
};

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function validateBackupPayload(raw: unknown): OctoPrismBackupPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1 && obj.schemaVersion !== 1) return null;

  const isFolderArray = (arr: unknown): arr is CollectionFolder[] =>
    Array.isArray(arr) &&
    arr.every(
      (f) =>
        f &&
        typeof f === 'object' &&
        typeof (f as CollectionFolder).id === 'string' &&
        typeof (f as CollectionFolder).name === 'string',
    );

  const isCommandArray = (arr: unknown): arr is SavedCommand[] =>
    Array.isArray(arr) &&
    arr.every(
      (c) =>
        c &&
        typeof c === 'object' &&
        typeof (c as SavedCommand).id === 'string' &&
        typeof (c as SavedCommand).title === 'string' &&
        typeof (c as SavedCommand).query === 'string' &&
        (VALID_DIMENSIONS as readonly string[]).includes((c as SavedCommand).dimension),
    );

  const isBookmarkArray = (arr: unknown): arr is BookmarkedItem[] =>
    Array.isArray(arr) &&
    arr.every(
      (b) =>
        b &&
        typeof b === 'object' &&
        typeof (b as BookmarkedItem).id === 'string' &&
        typeof (b as BookmarkedItem).title === 'string' &&
        typeof (b as BookmarkedItem).url === 'string' &&
        ['repo', 'issue', 'user'].includes((b as BookmarkedItem).type),
    );

  if (!Array.isArray(obj.savedCommands) || !Array.isArray(obj.bookmarks)) {
    return null;
  }

  if (
    !isFolderArray(obj.commandFolders ?? []) ||
    !isCommandArray(obj.savedCommands) ||
    !isFolderArray(obj.bookmarkFolders ?? []) ||
    !isBookmarkArray(obj.bookmarks)
  ) {
    return null;
  }

  const commandFolders: CollectionFolder[] = ((obj.commandFolders as CollectionFolder[]) ?? []).map(
    (f) => ({
      id: f.id,
      name: f.name,
      createdAt: typeof f.createdAt === 'number' ? f.createdAt : Date.now(),
    }),
  );

  const bookmarkFolders: CollectionFolder[] = (
    (obj.bookmarkFolders as CollectionFolder[]) ?? []
  ).map((f) => ({
    id: f.id,
    name: f.name,
    createdAt: typeof f.createdAt === 'number' ? f.createdAt : Date.now(),
  }));

  const savedCommands: SavedCommand[] = (obj.savedCommands as SavedCommand[]).map((c) => ({
    id: c.id,
    title: c.title,
    dimension: c.dimension,
    query: c.query,
    sort: typeof c.sort === 'string' && c.sort ? c.sort : 'best-match',
    order: c.order === 'asc' ? 'asc' : 'desc',
    folderId: typeof c.folderId === 'string' ? c.folderId : null,
    createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
  }));

  const bookmarks: BookmarkedItem[] = (obj.bookmarks as BookmarkedItem[]).map((b) => ({
    id: b.id,
    type: b.type,
    title: b.title,
    subtitle: typeof b.subtitle === 'string' ? b.subtitle : '',
    url: b.url,
    avatarUrl: typeof b.avatarUrl === 'string' ? b.avatarUrl : undefined,
    language: typeof b.language === 'string' || b.language === null ? b.language : undefined,
    stars: typeof b.stars === 'number' ? b.stars : undefined,
    folderId: typeof b.folderId === 'string' ? b.folderId : null,
    note: typeof b.note === 'string' ? b.note : '',
    tags: Array.isArray(b.tags)
      ? b.tags.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
      : [],
    savedAt: typeof b.savedAt === 'number' ? b.savedAt : Date.now(),
  }));

  const hiddenPresetIds: string[] = Array.isArray(obj.hiddenPresetIds)
    ? Array.from(
        new Set(
          obj.hiddenPresetIds.filter((id): id is string => typeof id === 'string'),
        ),
      )
    : [];

  const presetOverrides: Record<string, PresetOverride> = {};
  if (obj.presetOverrides && typeof obj.presetOverrides === 'object' && !Array.isArray(obj.presetOverrides)) {
    for (const [key, val] of Object.entries(obj.presetOverrides as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const rec = val as Record<string, unknown>;
      const clean: PresetOverride = {};
      if (typeof rec.title === 'string' && rec.title.trim()) clean.title = rec.title.trim();
      if (typeof rec.query === 'string' && rec.query.trim()) clean.query = rec.query.trim();
      if (typeof rec.tab === 'string' && (VALID_DIMENSIONS as readonly string[]).includes(rec.tab)) {
        clean.tab = rec.tab as SearchDimension;
      }
      if (typeof rec.sort === 'string' && rec.sort.trim()) clean.sort = rec.sort.trim();
      if (Object.keys(clean).length > 0) {
        presetOverrides[key] = clean;
      }
    }
  }

  return {
    schemaVersion: 1,
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    commandFolders,
    savedCommands,
    bookmarkFolders,
    bookmarks,
    hiddenPresetIds,
    presetOverrides,
  };
}

const BACKUP_REMINDER_THRESHOLD = 5;
const BACKUP_REMINDER_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Builds the state patch applied when cloud sync data is pulled from the Gist.
 * Keeps sync metadata consistent across manual restore and background auto-pull.
 */
function buildPulledSyncPatch(
  validated: OctoPrismBackupPayload,
  gistId: string,
  syncedAt: number,
  remoteSyncedAt: number | null,
) {
  return {
    commandFolders: validated.commandFolders,
    savedCommands: validated.savedCommands,
    bookmarkFolders: validated.bookmarkFolders,
    bookmarks: validated.bookmarks,
    hiddenPresetIds: validated.hiddenPresetIds ?? [],
    presetOverrides: validated.presetOverrides ?? {},
    syncGistId: gistId,
    lastSyncedAt: syncedAt,
    lastSyncedRemoteAt: remoteSyncedAt,
    syncStatus: 'success' as const,
    syncError: null,
    cloudBackupDetected: false,
  };
}

function parseRemoteUpdatedAt(value: string): number | null {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Guards against overlapping background auto-pull checks (e.g. focus + visibility events). */
let autoPullInFlight = false;

export function shouldRemindBackup(
  savedCommandsCount: number,
  bookmarksCount: number,
  lastBackupAt: number | null,
): boolean {
  if (savedCommandsCount + bookmarksCount < BACKUP_REMINDER_THRESHOLD) {
    return false;
  }
  if (lastBackupAt === null) return true;
  return Date.now() - lastBackupAt > BACKUP_REMINDER_INTERVAL_MS;
}

export const useWorkbenchStore = create<WorkbenchState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      language: 'zh-CN',
      githubToken: '',
      githubUser: null,
      sidebarCollapsed: false,
      commandFolders: [],
      savedCommands: [],
      bookmarkFolders: [],
      bookmarks: [],
      hiddenPresetIds: [],
      presetOverrides: {},
      lastBackupAt: null,
      syncGistId: null,
      autoSyncEnabled: false,
      lastSyncedAt: null,
      lastSyncedRemoteAt: null,

      activeView: 'search',
      activePresetId: DEFAULT_PRESET.id,
      activeCommandId: null,
      newRadarIds: [],
      compareRepos: [],
      compareDrawerOpen: false,
      dimension: DEFAULT_PRESET.dimension,
      query: INITIAL_QUERY,
      executedQuery: INITIAL_QUERY,
      sort: DEFAULT_PRESET.sort,
      order: DEFAULT_PRESET.order,
      page: 1,
      rateLimit: null,
      tokenInvalid: false,
      settingsOpen: false,
      settingsFocusSection: 'general',
      commandPaletteOpen: false,
      aiBaseUrl: INITIAL_AI_CONFIG.baseUrl,
      aiModel: INITIAL_AI_CONFIG.model,
      aiRememberKey: INITIAL_AI_CONFIG.rememberKey,
      aiApiKey: INITIAL_AI_APIKEY,
      syncStatus: 'idle',
      syncError: null,
      cloudBackupDetected: false,
      lastLocalMutationAt: 0,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setLanguage: (language) => set({ language }),
      toggleLanguage: () =>
        set((s) => ({ language: s.language === 'zh-CN' ? 'en-US' : 'zh-CN' })),
      setGithubToken: (githubToken) => {
        const cleaned = githubToken.trim();
        set((s) => ({
          githubToken: cleaned,
          githubUser: cleaned ? s.githubUser : null,
          tokenInvalid: false,
        }));
      },
      setGithubAuth: (token, user) =>
        set({
          githubToken: token.trim(),
          githubUser: user,
          tokenInvalid: false,
        }),
      clearGithubAuth: () =>
        set({
          githubToken: '',
          githubUser: null,
          tokenInvalid: false,
          syncGistId: null,
          autoSyncEnabled: false,
          lastSyncedAt: null,
          lastSyncedRemoteAt: null,
          syncStatus: 'idle',
          syncError: null,
          cloudBackupDetected: false,
        }),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setActiveView: (activeView) => set({ activeView }),

      setDimension: (dimension) => {
        const current = get();
        if (current.dimension === dimension && current.activeView === 'search') return;
        const fallback = DEFAULT_QUERY_BY_DIMENSION[dimension];
        set({
          activeView: 'search',
          activePresetId: null,
          activeCommandId: null,
          newRadarIds: [],
          dimension,
          query: fallback.query,
          executedQuery: fallback.query,
          sort: fallback.sort,
          order: fallback.order,
          page: 1,
        });
      },

      setQuery: (query) => set({ query, activePresetId: null }),

      executeQuery: (overrideQuery) => {
        const nextQuery = (overrideQuery ?? get().query).trim();
        set((s) => ({
          activeView: 'search',
          query: nextQuery,
          executedQuery: nextQuery,
          page: 1,
          ...(nextQuery !== s.executedQuery
            ? { activeCommandId: null, newRadarIds: [] }
            : {}),
        }));
      },

      setSort: (sort, order = 'desc') => set({ sort, order, page: 1 }),
      setPage: (page) => set({ page }),

      applyPreset: (preset) => {
        const override = get().presetOverrides[preset.id];
        const generated = override?.query?.trim() || preset.buildQuery();
        set({
          activeView: 'search',
          activePresetId: preset.id,
          activeCommandId: null,
          newRadarIds: [],
          dimension: override?.tab ? normalizeDimension(override.tab) : preset.dimension,
          query: generated,
          executedQuery: generated,
          sort: override?.sort || preset.sort,
          order: preset.order,
          page: 1,
        });
      },

      updateDefaultPreset: (id, patch) => {
        const state = get();
        const prev = state.presetOverrides[id] ?? {};
        const merged: PresetOverride = {
          ...prev,
          ...(patch.title !== undefined ? { title: patch.title.trim() || undefined } : {}),
          ...(patch.query !== undefined ? { query: patch.query.trim() || undefined } : {}),
          ...(patch.tab !== undefined ? { tab: patch.tab } : {}),
          ...(patch.sort !== undefined ? { sort: patch.sort } : {}),
        };
        const nextOverrides = { ...state.presetOverrides };
        if (!merged.title && !merged.query && !merged.tab && !merged.sort) {
          delete nextOverrides[id];
        } else {
          nextOverrides[id] = merged;
        }

        set({ presetOverrides: nextOverrides, lastLocalMutationAt: Date.now() });

        if (state.activePresetId === id) {
          const base = PRESET_SCENARIOS.find((p) => p.id === id);
          if (base) {
            const nextQuery = merged.query || base.buildQuery();
            set({
              activeView: 'search',
              dimension: merged.tab ? normalizeDimension(merged.tab) : base.dimension,
              query: nextQuery,
              executedQuery: nextQuery,
              sort: merged.sort || base.sort,
              order: base.order,
              page: 1,
            });
          }
        }
      },

      hideDefaultPreset: (id) => {
        const state = get();
        const nextHidden = state.hiddenPresetIds.includes(id)
          ? state.hiddenPresetIds
          : [...state.hiddenPresetIds, id];

        set({ hiddenPresetIds: nextHidden, lastLocalMutationAt: Date.now() });

        if (state.activePresetId === id) {
          const nextVisible = PRESET_SCENARIOS.find((p) => !nextHidden.includes(p.id));
          if (nextVisible) {
            get().applyPreset(nextVisible);
          } else {
            set({ activePresetId: null });
          }
        }
      },

      resetDefaultPresets: () => {
        const state = get();
        set({
          hiddenPresetIds: [],
          presetOverrides: {},
          lastLocalMutationAt: Date.now(),
        });
        if (state.activePresetId) {
          const base = PRESET_SCENARIOS.find((p) => p.id === state.activePresetId);
          if (base) {
            const generated = base.buildQuery();
            set({
              dimension: base.dimension,
              query: generated,
              executedQuery: generated,
              sort: base.sort,
              order: base.order,
              page: 1,
            });
          }
        }
      },

      setRateLimit: (rateLimit) => set({ rateLimit }),
      setTokenInvalid: (tokenInvalid) => set({ tokenInvalid }),
      setSettingsOpen: (settingsOpen) =>
        set((s) => ({
          settingsOpen,
          settingsFocusSection: settingsOpen ? s.settingsFocusSection : 'general',
        })),
      openSettingsToGitHub: () =>
        set({
          settingsOpen: true,
          settingsFocusSection: 'github',
        }),
      openSettingsToAi: () =>
        set({
          settingsOpen: true,
          settingsFocusSection: 'ai',
        }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      setAiSettings: ({ baseUrl, model, apiKey, rememberKey }) => {
        const cleanBaseUrl = baseUrl.trim();
        const cleanModel = model.trim();
        const cleanKey = apiKey.trim();
        const effectiveRemember = Boolean(rememberKey && cleanKey);
        saveAiConfig({
          baseUrl: cleanBaseUrl,
          model: cleanModel,
          rememberKey: effectiveRemember,
        });
        saveAiApiKey(cleanKey, effectiveRemember);
        set({
          aiBaseUrl: cleanBaseUrl,
          aiModel: cleanModel,
          aiRememberKey: effectiveRemember,
          aiApiKey: cleanKey,
        });
      },
      clearAiApiKey: () => {
        const { aiBaseUrl, aiModel } = get();
        clearAiApiKeyStorage();
        saveAiConfig({
          baseUrl: aiBaseUrl,
          model: aiModel,
          rememberKey: false,
        });
        set({
          aiApiKey: '',
          aiRememberKey: false,
        });
      },

      createCommandFolder: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const folder: CollectionFolder = {
          id: createId('cf'),
          name: trimmed,
          createdAt: Date.now(),
        };
        set((s) => ({
          commandFolders: [...s.commandFolders, folder],
          lastLocalMutationAt: Date.now(),
        }));
        return folder;
      },

      renameCommandFolder: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((s) => ({
          commandFolders: s.commandFolders.map((f) =>
            f.id === id ? { ...f, name: trimmed } : f,
          ),
          lastLocalMutationAt: Date.now(),
        }));
      },

      deleteCommandFolder: (id) =>
        set((s) => ({
          commandFolders: s.commandFolders.filter((f) => f.id !== id),
          savedCommands: s.savedCommands.map((cmd) =>
            cmd.folderId === id ? { ...cmd, folderId: null } : cmd,
          ),
          lastLocalMutationAt: Date.now(),
        })),

      saveCommand: (title, folderId = null) => {
        const { dimension, query, sort, order, savedCommands } = get();
        const trimmedTitle = title.trim();
        const trimmedQuery = query.trim();
        if (!trimmedTitle || !trimmedQuery) return;
        const entry: SavedCommand = {
          id: createId('cmd'),
          title: trimmedTitle,
          dimension,
          query: trimmedQuery,
          sort,
          order,
          folderId: folderId ?? null,
          createdAt: Date.now(),
        };
        set({ savedCommands: [entry, ...savedCommands], lastLocalMutationAt: Date.now() });
      },

      updateSavedCommand: (id, patch) =>
        set((s) => ({
          savedCommands: s.savedCommands.map((cmd) =>
            cmd.id === id
              ? {
                  ...cmd,
                  ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
                  ...(patch.query !== undefined ? { query: patch.query.trim() } : {}),
                  ...(patch.dimension !== undefined ? { dimension: patch.dimension } : {}),
                  ...(patch.folderId !== undefined ? { folderId: patch.folderId } : {}),
                }
              : cmd,
          ),
          lastLocalMutationAt: Date.now(),
        })),

      deleteSavedCommand: (id) =>
        set((s) => ({
          savedCommands: s.savedCommands.filter((item) => item.id !== id),
          lastLocalMutationAt: Date.now(),
        })),

      loadSavedCommand: (cmd) =>
        set({
          activeView: 'search',
          activePresetId: null,
          activeCommandId: cmd.id,
          newRadarIds: [],
          dimension: normalizeDimension(cmd.dimension),
          query: cmd.query,
          executedQuery: cmd.query,
          sort: cmd.sort,
          order: cmd.order,
          page: 1,
        }),

      recordCommandSnapshot: (commandId, itemIds) => {
        const state = get();
        const cmd = state.savedCommands.find((c) => c.id === commandId);
        if (!cmd || itemIds.length === 0) return;

        const prevSeen = Array.isArray(cmd.lastSeenIds) ? cmd.lastSeenIds : null;
        const prevSet = prevSeen ? new Set(prevSeen) : null;
        const newIds = prevSet ? itemIds.filter((id) => !prevSet.has(id)) : [];
        const merged = Array.from(new Set([...itemIds, ...(prevSeen ?? [])])).slice(0, 120);

        set({
          newRadarIds: newIds,
          savedCommands: state.savedCommands.map((c) =>
            c.id === commandId
              ? {
                  ...c,
                  lastSeenIds: merged,
                  lastCheckedAt: Date.now(),
                  lastNewCount: newIds.length,
                }
              : c,
          ),
        });
      },

      applySharedSearch: (payload) => {
        const dim = normalizeDimension(payload.dimension);
        const fallback = DEFAULT_QUERY_BY_DIMENSION[dim];
        const q = payload.query.trim();
        if (!q) return;
        set({
          activeView: 'search',
          activePresetId: null,
          activeCommandId: null,
          newRadarIds: [],
          dimension: dim,
          query: q,
          executedQuery: q,
          sort: payload.sort || fallback.sort,
          order: payload.order || fallback.order,
          page: 1,
        });
      },

      toggleCompareRepo: (repo) =>
        set((s) => {
          const exists = s.compareRepos.some((r) => r.id === repo.id);
          if (exists) {
            return {
              compareRepos: s.compareRepos.filter((r) => r.id !== repo.id),
            };
          }
          if (s.compareRepos.length >= 4) return s;
          return {
            compareRepos: [...s.compareRepos, repo],
          };
        }),

      removeCompareRepo: (repoId) =>
        set((s) => {
          const next = s.compareRepos.filter((r) => r.id !== repoId);
          return {
            compareRepos: next,
            ...(next.length === 0 ? { compareDrawerOpen: false } : {}),
          };
        }),

      clearCompareRepos: () =>
        set({ compareRepos: [], compareDrawerOpen: false }),

      setCompareDrawerOpen: (compareDrawerOpen) => set({ compareDrawerOpen }),

      importBookmarkedRepos: (items) => {
        if (items.length === 0) return 0;
        const state = get();
        const existingIds = new Set(state.bookmarks.map((b) => b.id));
        const folderByName = new Map(
          state.bookmarkFolders.map((f) => [f.name.trim().toLowerCase(), f]),
        );
        const nextFolders = [...state.bookmarkFolders];
        const added: BookmarkedItem[] = [];
        const now = Date.now();

        for (const item of items) {
          if (existingIds.has(item.id)) continue;
          let folderId = item.folderId ?? null;
          if (!folderId && item.suggestedFolderName?.trim()) {
            const rawName = item.suggestedFolderName.trim();
            const key = rawName.toLowerCase();
            let folder = folderByName.get(key);
            if (!folder) {
              folder = {
                id: createId('bf'),
                name: rawName,
                createdAt: now,
              };
              nextFolders.push(folder);
              folderByName.set(key, folder);
            }
            folderId = folder.id;
          }

          const { suggestedFolderName: _ignored, ...rest } = item;
          added.push({
            ...rest,
            folderId,
            savedAt: now,
          });
          existingIds.add(item.id);
        }

        if (added.length === 0) return 0;

        set({
          bookmarkFolders: nextFolders,
          bookmarks: [...added, ...state.bookmarks],
          lastLocalMutationAt: now,
        });
        return added.length;
      },

      createBookmarkFolder: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const folder: CollectionFolder = {
          id: createId('bf'),
          name: trimmed,
          createdAt: Date.now(),
        };
        set((s) => ({
          bookmarkFolders: [...s.bookmarkFolders, folder],
          lastLocalMutationAt: Date.now(),
        }));
        return folder;
      },

      renameBookmarkFolder: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((s) => ({
          bookmarkFolders: s.bookmarkFolders.map((f) =>
            f.id === id ? { ...f, name: trimmed } : f,
          ),
          lastLocalMutationAt: Date.now(),
        }));
      },

      deleteBookmarkFolder: (id) =>
        set((s) => ({
          bookmarkFolders: s.bookmarkFolders.filter((f) => f.id !== id),
          bookmarks: s.bookmarks.map((item) =>
            item.folderId === id ? { ...item, folderId: null } : item,
          ),
          lastLocalMutationAt: Date.now(),
        })),

      toggleBookmark: (item) =>
        set((s) => {
          const exists = s.bookmarks.some((b) => b.id === item.id);
          if (exists) {
            return {
              bookmarks: s.bookmarks.filter((b) => b.id !== item.id),
              lastLocalMutationAt: Date.now(),
            };
          }
          return {
            bookmarks: [
              {
                ...item,
                folderId: item.folderId ?? null,
                note: item.note ?? '',
                tags: item.tags ?? [],
                savedAt: Date.now(),
              },
              ...s.bookmarks,
            ],
            lastLocalMutationAt: Date.now(),
          };
        }),

      upsertBookmark: (item) =>
        set((s) => {
          const existing = s.bookmarks.find((b) => b.id === item.id);
          if (existing) {
            return {
              bookmarks: s.bookmarks.map((b) =>
                b.id === item.id
                  ? {
                      ...b,
                      ...item,
                      folderId: item.folderId !== undefined ? item.folderId : b.folderId,
                      note: item.note !== undefined ? item.note : b.note,
                      tags: item.tags !== undefined ? item.tags : b.tags,
                    }
                  : b,
              ),
              lastLocalMutationAt: Date.now(),
            };
          }
          return {
            bookmarks: [
              {
                ...item,
                folderId: item.folderId ?? null,
                note: item.note ?? '',
                tags: item.tags ?? [],
                savedAt: Date.now(),
              },
              ...s.bookmarks,
            ],
            lastLocalMutationAt: Date.now(),
          };
        }),

      updateBookmark: (id, patch) =>
        set((s) => ({
          bookmarks: s.bookmarks.map((b) =>
            b.id === id
              ? {
                  ...b,
                  ...(patch.folderId !== undefined ? { folderId: patch.folderId } : {}),
                  ...(patch.note !== undefined ? { note: patch.note } : {}),
                  ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
                }
              : b,
          ),
          lastLocalMutationAt: Date.now(),
        })),

      removeBookmark: (id) =>
        set((s) => ({
          bookmarks: s.bookmarks.filter((b) => b.id !== id),
          lastLocalMutationAt: Date.now(),
        })),

      exportBackupData: () => {
        const {
          commandFolders,
          savedCommands,
          bookmarkFolders,
          bookmarks,
          hiddenPresetIds,
          presetOverrides,
        } = get();
        return {
          schemaVersion: 1,
          version: 1,
          exportedAt: new Date().toISOString(),
          commandFolders,
          savedCommands,
          bookmarkFolders,
          bookmarks,
          hiddenPresetIds,
          presetOverrides,
        };
      },

      importBackupData: (payload) => {
        const state = get();
        const existingCmdFolderIds = new Set(state.commandFolders.map((f) => f.id));
        const existingBmFolderIds = new Set(state.bookmarkFolders.map((f) => f.id));
        const existingCmdIds = new Set(state.savedCommands.map((c) => c.id));
        const existingBmIds = new Set(state.bookmarks.map((b) => b.id));

        const newCmdFolders = payload.commandFolders.filter(
          (f) => !existingCmdFolderIds.has(f.id),
        );
        const newBmFolders = payload.bookmarkFolders.filter(
          (f) => !existingBmFolderIds.has(f.id),
        );
        const newCommands = payload.savedCommands.filter((c) => !existingCmdIds.has(c.id));
        const newBookmarks = payload.bookmarks.filter((b) => !existingBmIds.has(b.id));

        const mergedHiddenPresets =
          payload.hiddenPresetIds !== undefined
            ? Array.from(new Set([...state.hiddenPresetIds, ...payload.hiddenPresetIds]))
            : state.hiddenPresetIds;

        const mergedPresetOverrides =
          payload.presetOverrides !== undefined
            ? { ...state.presetOverrides, ...payload.presetOverrides }
            : state.presetOverrides;

        set({
          commandFolders: [...state.commandFolders, ...newCmdFolders],
          bookmarkFolders: [...state.bookmarkFolders, ...newBmFolders],
          savedCommands: [...newCommands, ...state.savedCommands],
          bookmarks: [...newBookmarks, ...state.bookmarks],
          hiddenPresetIds: mergedHiddenPresets,
          presetOverrides: mergedPresetOverrides,
          lastLocalMutationAt: Date.now(),
        });

        return {
          commandsAdded: newCommands.length,
          bookmarksAdded: newBookmarks.length,
          foldersAdded: newCmdFolders.length + newBmFolders.length,
        };
      },

      markBackupExported: () => set({ lastBackupAt: Date.now() }),

      setAutoSyncEnabled: (autoSyncEnabled) =>
        set({
          autoSyncEnabled,
          syncError: null,
        }),

      clearSyncFeedback: () =>
        set({
          syncStatus: 'idle',
          syncError: null,
        }),

      discoverCloudSyncGist: async () => {
        const token = get().githubToken.trim();
        if (!token) return false;
        try {
          const found = await findSyncGist(token);
          if (found) {
            set({
              syncGistId: found.id,
              cloudBackupDetected: true,
            });
            return true;
          }
          return false;
        } catch {
          // Silent on auto-discovery (e.g., user token may be read-only without Gists scope)
          return false;
        }
      },

      pushToCloudSync: async () => {
        const state = get();
        const token = state.githubToken.trim();
        if (!token) return false;

        set({ syncStatus: 'syncing', syncError: null });

        try {
          let targetGistId = state.syncGistId;
          if (!targetGistId) {
            const existing = await findSyncGist(token);
            if (existing) {
              targetGistId = existing.id;
            }
          }

          const payload = get().exportBackupData();
          const result = await upsertSyncGist(
            token,
            JSON.stringify(payload, null, 2),
            targetGistId,
          );

          set({
            syncGistId: result.id,
            lastSyncedAt: Date.now(),
            lastSyncedRemoteAt: parseRemoteUpdatedAt(result.updated_at),
            syncStatus: 'success',
            syncError: null,
            cloudBackupDetected: false,
          });
          return true;
        } catch (err) {
          const code: GistSyncErrorCode =
            err instanceof GistSyncError ? err.code : 'GIST_API_ERROR';
          set({
            syncStatus: 'error',
            syncError: code,
            ...(code === 'GIST_AUTH_FAILED' ? { tokenInvalid: true } : {}),
          });
          return false;
        }
      },

      pullFromCloudSync: async () => {
        const state = get();
        const token = state.githubToken.trim();
        if (!token) return false;

        set({ syncStatus: 'syncing', syncError: null });

        try {
          let targetGistId = state.syncGistId;
          if (!targetGistId) {
            const existing = await findSyncGist(token);
            if (!existing) {
              set({
                syncStatus: 'error',
                syncError: 'GIST_NOT_FOUND',
              });
              return false;
            }
            targetGistId = existing.id;
          }

          const gist = await getSyncGist(token, targetGistId);
          let parsed: unknown;
          try {
            parsed = JSON.parse(gist.content);
          } catch {
            throw new GistSyncError('GIST_INVALID_DATA', 422, 'Corrupted cloud sync data');
          }

          const validated = validateBackupPayload(parsed);
          if (!validated) {
            throw new GistSyncError('GIST_INVALID_DATA', 422, 'Unsupported cloud sync schema');
          }

          // Replace synced collections without touching githubToken, githubUser, syncGistId, autoSyncEnabled, lastBackupAt, or lastLocalMutationAt
          set(
            buildPulledSyncPatch(
              validated,
              gist.id,
              Date.now(),
              parseRemoteUpdatedAt(gist.updated_at),
            ),
          );
          return true;
        } catch (err) {
          const code: GistSyncErrorCode =
            err instanceof GistSyncError ? err.code : 'GIST_API_ERROR';
          if (code === 'GIST_NOT_FOUND') {
            set({ syncGistId: null, lastSyncedRemoteAt: null });
          }
          set({
            syncStatus: 'error',
            syncError: code,
            ...(code === 'GIST_AUTH_FAILED' ? { tokenInvalid: true } : {}),
          });
          return false;
        }
      },

      /**
       * Background pull used when auto-sync is on (page load / focus / tab visible).
       * Pulls only when the remote Gist is newer than lastSyncedAt AND there are no
       * unpushed local mutations. Stays silent on transient failures.
       */
      autoPullFromCloudSync: async () => {
        const state = get();
        const token = state.githubToken.trim();
        if (
          !token ||
          !state.autoSyncEnabled ||
          state.tokenInvalid ||
          state.syncStatus === 'syncing' ||
          autoPullInFlight
        ) {
          return false;
        }
        // Never overwrite local edits that have not been pushed yet.
        if (state.lastLocalMutationAt > (state.lastSyncedAt ?? 0)) {
          return false;
        }

        autoPullInFlight = true;
        try {
          let targetGistId = state.syncGistId;
          if (!targetGistId) {
            const existing = await findSyncGist(token);
            if (!existing) return false;
            targetGistId = existing.id;
          }

          const gist = await getSyncGist(token, targetGistId);
          const remoteUpdatedAt = parseRemoteUpdatedAt(gist.updated_at);
          const lastSyncedRemoteAt = get().lastSyncedRemoteAt ?? 0;
          if (remoteUpdatedAt === null || remoteUpdatedAt <= lastSyncedRemoteAt) {
            // Remote is unchanged: only remember a newly discovered gist id.
            if (get().syncGistId !== gist.id) {
              set({ syncGistId: gist.id, cloudBackupDetected: false });
            }
            return false;
          }

          // Re-check after the network round-trip: a local edit or manual sync may have started.
          const latest = get();
          if (
            latest.lastLocalMutationAt > (latest.lastSyncedAt ?? 0) ||
            latest.syncStatus === 'syncing'
          ) {
            return false;
          }

          let parsed: unknown;
          try {
            parsed = JSON.parse(gist.content);
          } catch {
            throw new GistSyncError('GIST_INVALID_DATA', 422, 'Corrupted cloud sync data');
          }
          const validated = validateBackupPayload(parsed);
          if (!validated) {
            throw new GistSyncError('GIST_INVALID_DATA', 422, 'Unsupported cloud sync schema');
          }

          set(buildPulledSyncPatch(validated, gist.id, Date.now(), remoteUpdatedAt));
          return true;
        } catch (err) {
          if (err instanceof GistSyncError && err.code === 'GIST_AUTH_FAILED') {
            set({ tokenInvalid: true });
          }
          // Silent on background checks: do not clobber manual sync feedback with transient errors.
          return false;
        } finally {
          autoPullInFlight = false;
        }
      },
    }),
    {
      name: 'octoprism-workbench-v1',
      partialize: (state) => ({
        theme: state.theme,
        language: state.language,
        githubToken: state.githubToken,
        githubUser: state.githubUser,
        sidebarCollapsed: state.sidebarCollapsed,
        commandFolders: state.commandFolders,
        savedCommands: state.savedCommands,
        bookmarkFolders: state.bookmarkFolders,
        bookmarks: state.bookmarks,
        hiddenPresetIds: state.hiddenPresetIds,
        presetOverrides: state.presetOverrides,
        lastBackupAt: state.lastBackupAt,
        syncGistId: state.syncGistId,
        autoSyncEnabled: state.autoSyncEnabled,
        lastSyncedAt: state.lastSyncedAt,
        lastSyncedRemoteAt: state.lastSyncedRemoteAt,
        lastLocalMutationAt: state.lastLocalMutationAt,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<WorkbenchState> & {
          activeTab?: string;
        };
        const safeCommands = Array.isArray(persisted.savedCommands)
          ? persisted.savedCommands.filter((c) =>
              (VALID_DIMENSIONS as readonly string[]).includes(c.dimension),
            )
          : currentState.savedCommands;

        const safeDimension =
          persisted.activeTab === 'code'
            ? 'repositories'
            : normalizeDimension(persisted.dimension ?? currentState.dimension);

        return {
          ...currentState,
          ...persisted,
          dimension: safeDimension,
          savedCommands: safeCommands,
        };
      },
    },
  ),
);
