import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RateLimitInfo, SearchDimension } from '@/lib/github-api';
import { getDefaultPreset, type PresetScenario } from '@/features/presets/presets';

export type AppTheme = 'dark' | 'light';
export type AppLanguage = 'zh-CN' | 'en-US';
export type WorkbenchView = 'search' | 'saved' | 'bookmarks';

export interface SavedCommand {
  id: string;
  title: string;
  dimension: SearchDimension;
  query: string;
  sort: string;
  order: 'desc' | 'asc';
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
  savedAt: number;
}

interface WorkbenchState {
  // Persisted settings & collections
  theme: AppTheme;
  language: AppLanguage;
  githubToken: string;
  sidebarCollapsed: boolean;
  savedCommands: SavedCommand[];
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

  // Actions
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
  setLanguage: (language: AppLanguage) => void;
  toggleLanguage: () => void;
  setGithubToken: (token: string) => void;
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

  saveCommand: (title: string) => void;
  deleteSavedCommand: (id: string) => void;
  loadSavedCommand: (cmd: SavedCommand) => void;

  toggleBookmark: (item: Omit<BookmarkedItem, 'savedAt'>) => void;
  removeBookmark: (id: string) => void;
}

const DEFAULT_PRESET = getDefaultPreset();
const INITIAL_QUERY = DEFAULT_PRESET.buildQuery();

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
  code: {
    query: 'language:TypeScript "createContext"',
    sort: 'best-match',
    order: 'desc',
  },
};

export const useWorkbenchStore = create<WorkbenchState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      language: 'zh-CN',
      githubToken: '',
      sidebarCollapsed: false,
      savedCommands: [],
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
      setGithubToken: (githubToken) => set({ githubToken: githubToken.trim() }),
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

      saveCommand: (title) => {
        const { dimension, query, sort, order, savedCommands } = get();
        const trimmedTitle = title.trim();
        const trimmedQuery = query.trim();
        if (!trimmedTitle || !trimmedQuery) return;
        const entry: SavedCommand = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: trimmedTitle,
          dimension,
          query: trimmedQuery,
          sort,
          order,
          createdAt: Date.now(),
        };
        set({ savedCommands: [entry, ...savedCommands] });
      },

      deleteSavedCommand: (id) =>
        set((s) => ({
          savedCommands: s.savedCommands.filter((item) => item.id !== id),
        })),

      loadSavedCommand: (cmd) =>
        set({
          activeView: 'search',
          activePresetId: null,
          dimension: cmd.dimension,
          query: cmd.query,
          executedQuery: cmd.query,
          sort: cmd.sort,
          order: cmd.order,
          page: 1,
        }),

      toggleBookmark: (item) =>
        set((s) => {
          const exists = s.bookmarks.some((b) => b.id === item.id);
          if (exists) {
            return { bookmarks: s.bookmarks.filter((b) => b.id !== item.id) };
          }
          return {
            bookmarks: [{ ...item, savedAt: Date.now() }, ...s.bookmarks],
          };
        }),

      removeBookmark: (id) =>
        set((s) => ({
          bookmarks: s.bookmarks.filter((b) => b.id !== id),
        })),
    }),
    {
      name: 'octoprism-workbench-v1',
      partialize: (state) => ({
        theme: state.theme,
        language: state.language,
        githubToken: state.githubToken,
        sidebarCollapsed: state.sidebarCollapsed,
        savedCommands: state.savedCommands,
        bookmarks: state.bookmarks,
      }),
    },
  ),
);
