import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  GitHubAuthenticatedUser,
  RateLimitInfo,
  SearchDimension,
} from '@/lib/github-api';
import { getDefaultPreset, type PresetScenario } from '@/features/presets/presets';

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

export interface OctoPrismBackupPayload {
  version: 1;
  exportedAt: string;
  commandFolders: CollectionFolder[];
  savedCommands: SavedCommand[];
  bookmarkFolders: CollectionFolder[];
  bookmarks: BookmarkedItem[];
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

  // Active workbench session state
  activeView: WorkbenchView;
  activePresetId: string | null;
  dimension: SearchDimension;
  query: string;
  executedQuery: string;
  sort: string;
  order: 'desc' | 'asc';
  page: number;
  rateLimit: RateLimitInfo | null;
  settingsOpen: boolean;
  commandPaletteOpen: boolean;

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
  setRateLimit: (info: RateLimitInfo) => void;
  setSettingsOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;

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

  // Bookmarks & bookmark folders
  createBookmarkFolder: (name: string) => CollectionFolder | null;
  renameBookmarkFolder: (id: string, name: string) => void;
  deleteBookmarkFolder: (id: string) => void;
  toggleBookmark: (item: Omit<BookmarkedItem, 'savedAt'>) => void;
  upsertBookmark: (item: Omit<BookmarkedItem, 'savedAt'>) => void;
  updateBookmark: (
    id: string,
    patch: Partial<Pick<BookmarkedItem, 'folderId' | 'note' | 'tags'>>,
  ) => void;
  removeBookmark: (id: string) => void;

  // Backup export & import (strictly excludes githubToken)
  exportBackupData: () => OctoPrismBackupPayload;
  importBackupData: (payload: OctoPrismBackupPayload) => ImportResultSummary;
}

const DEFAULT_PRESET = getDefaultPreset();
const INITIAL_QUERY = DEFAULT_PRESET.buildQuery();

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
  if (obj.version !== 1) return null;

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

  return {
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    commandFolders,
    savedCommands,
    bookmarkFolders,
    bookmarks,
  };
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

      activeView: 'search',
      activePresetId: DEFAULT_PRESET.id,
      dimension: DEFAULT_PRESET.dimension,
      query: INITIAL_QUERY,
      executedQuery: INITIAL_QUERY,
      sort: DEFAULT_PRESET.sort,
      order: DEFAULT_PRESET.order,
      page: 1,
      rateLimit: null,
      settingsOpen: false,
      commandPaletteOpen: false,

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
        }));
      },
      setGithubAuth: (token, user) =>
        set({
          githubToken: token.trim(),
          githubUser: user,
        }),
      clearGithubAuth: () =>
        set({
          githubToken: '',
          githubUser: null,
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
        set({
          activeView: 'search',
          query: nextQuery,
          executedQuery: nextQuery,
          page: 1,
        });
      },

      setSort: (sort, order = 'desc') => set({ sort, order, page: 1 }),
      setPage: (page) => set({ page }),

      applyPreset: (preset) => {
        const generated = preset.buildQuery();
        set({
          activeView: 'search',
          activePresetId: preset.id,
          dimension: preset.dimension,
          query: generated,
          executedQuery: generated,
          sort: preset.sort,
          order: preset.order,
          page: 1,
        });
      },

      setRateLimit: (rateLimit) => set({ rateLimit }),
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),

      createCommandFolder: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const folder: CollectionFolder = {
          id: createId('cf'),
          name: trimmed,
          createdAt: Date.now(),
        };
        set((s) => ({ commandFolders: [...s.commandFolders, folder] }));
        return folder;
      },

      renameCommandFolder: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((s) => ({
          commandFolders: s.commandFolders.map((f) =>
            f.id === id ? { ...f, name: trimmed } : f,
          ),
        }));
      },

      deleteCommandFolder: (id) =>
        set((s) => ({
          commandFolders: s.commandFolders.filter((f) => f.id !== id),
          savedCommands: s.savedCommands.map((cmd) =>
            cmd.folderId === id ? { ...cmd, folderId: null } : cmd,
          ),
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
        set({ savedCommands: [entry, ...savedCommands] });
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
        })),

      deleteSavedCommand: (id) =>
        set((s) => ({
          savedCommands: s.savedCommands.filter((item) => item.id !== id),
        })),

      loadSavedCommand: (cmd) =>
        set({
          activeView: 'search',
          activePresetId: null,
          dimension: normalizeDimension(cmd.dimension),
          query: cmd.query,
          executedQuery: cmd.query,
          sort: cmd.sort,
          order: cmd.order,
          page: 1,
        }),

      createBookmarkFolder: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const folder: CollectionFolder = {
          id: createId('bf'),
          name: trimmed,
          createdAt: Date.now(),
        };
        set((s) => ({ bookmarkFolders: [...s.bookmarkFolders, folder] }));
        return folder;
      },

      renameBookmarkFolder: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((s) => ({
          bookmarkFolders: s.bookmarkFolders.map((f) =>
            f.id === id ? { ...f, name: trimmed } : f,
          ),
        }));
      },

      deleteBookmarkFolder: (id) =>
        set((s) => ({
          bookmarkFolders: s.bookmarkFolders.filter((f) => f.id !== id),
          bookmarks: s.bookmarks.map((item) =>
            item.folderId === id ? { ...item, folderId: null } : item,
          ),
        })),

      toggleBookmark: (item) =>
        set((s) => {
          const exists = s.bookmarks.some((b) => b.id === item.id);
          if (exists) {
            return { bookmarks: s.bookmarks.filter((b) => b.id !== item.id) };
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
        })),

      removeBookmark: (id) =>
        set((s) => ({
          bookmarks: s.bookmarks.filter((b) => b.id !== id),
        })),

      exportBackupData: () => {
        const { commandFolders, savedCommands, bookmarkFolders, bookmarks } = get();
        return {
          version: 1,
          exportedAt: new Date().toISOString(),
          commandFolders,
          savedCommands,
          bookmarkFolders,
          bookmarks,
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

        set({
          commandFolders: [...state.commandFolders, ...newCmdFolders],
          bookmarkFolders: [...state.bookmarkFolders, ...newBmFolders],
          savedCommands: [...newCommands, ...state.savedCommands],
          bookmarks: [...newBookmarks, ...state.bookmarks],
        });

        return {
          commandsAdded: newCommands.length,
          bookmarksAdded: newBookmarks.length,
          foldersAdded: newCmdFolders.length + newBmFolders.length,
        };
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
