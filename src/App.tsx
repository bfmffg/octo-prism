import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookMarked, CircleDot, Users } from 'lucide-react';
import { cn } from 'cn';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CommandBar } from '@/components/CommandBar';
import { CommandPalette } from '@/components/CommandPalette';
import { CompareDrawer } from '@/components/CompareDrawer';
import { SettingsModal } from '@/components/SettingsModal';
import { Sidebar } from '@/components/Sidebar';
import { QuickFilterBar } from '@/features/query-builder/QuickFilterBar';
import {
  BookmarksView,
  SavedCommandsView,
} from '@/features/results/CollectionsView';
import {
  SearchResults,
  useGitHubSearchQuery,
} from '@/features/results/SearchResults';
import {
  fetchAuthenticatedUser,
  GitHubApiError,
  type SearchDimension,
} from '@/lib/github-api';
import { parseShareSearchHash } from '@/lib/share-link';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

const DIMENSIONS: {
  id: SearchDimension;
  labelKey: string;
  icon: typeof BookMarked;
}[] = [
  { id: 'repositories', labelKey: 'tabs.repositories', icon: BookMarked },
  { id: 'issues', labelKey: 'tabs.issues', icon: CircleDot },
  { id: 'users', labelKey: 'tabs.users', icon: Users },
];

export default function App() {
  const { t, i18n } = useTranslation();
  const theme = useWorkbenchStore((s) => s.theme);
  const language = useWorkbenchStore((s) => s.language);
  const activeView = useWorkbenchStore((s) => s.activeView);
  const dimension = useWorkbenchStore((s) => s.dimension);
  const setDimension = useWorkbenchStore((s) => s.setDimension);
  const githubToken = useWorkbenchStore((s) => s.githubToken);
  const githubUser = useWorkbenchStore((s) => s.githubUser);
  const setGithubAuth = useWorkbenchStore((s) => s.setGithubAuth);
  const setTokenInvalid = useWorkbenchStore((s) => s.setTokenInvalid);
  const autoSyncEnabled = useWorkbenchStore((s) => s.autoSyncEnabled);
  const lastLocalMutationAt = useWorkbenchStore((s) => s.lastLocalMutationAt);
  const lastSyncedAt = useWorkbenchStore((s) => s.lastSyncedAt);
  const pushToCloudSync = useWorkbenchStore((s) => s.pushToCloudSync);
  const autoPullFromCloudSync = useWorkbenchStore((s) => s.autoPullFromCloudSync);
  const applySharedSearch = useWorkbenchStore((s) => s.applySharedSearch);

  const [syntaxOpen, setSyntaxOpen] = useState(false);

  const queryResult = useGitHubSearchQuery();

  // Hydrate shared search from URL hash on initial load (zero backend, zero secrets)
  useEffect(() => {
    const shared = parseShareSearchHash(window.location.hash);
    if (shared) {
      applySharedSearch(shared);
    }
  }, [applySharedSearch]);

  // 5-second debounced auto-sync when local collections/presets change
  useEffect(() => {
    if (!autoSyncEnabled || !githubToken.trim() || lastLocalMutationAt === 0) return;
    if (lastLocalMutationAt <= (lastSyncedAt ?? 0)) return;
    const timer = window.setTimeout(() => {
      void pushToCloudSync();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [autoSyncEnabled, githubToken, lastLocalMutationAt, lastSyncedAt, pushToCloudSync]);

  // Pull remote changes when auto-sync is on: on load, window focus, and tab re-focus.
  // The store method itself skips when local edits are unpushed or the remote is unchanged.
  useEffect(() => {
    if (!autoSyncEnabled || !githubToken.trim()) return;
    let cancelled = false;
    let lastCheckAt = 0;
    const CHECK_INTERVAL_MS = 30_000;

    const check = (force = false) => {
      if (cancelled) return;
      const now = Date.now();
      if (!force && now - lastCheckAt < CHECK_INTERVAL_MS) return;
      lastCheckAt = now;
      void autoPullFromCloudSync();
    };
    const handleFocus = () => check();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') check();
    };

    // Defer the initial check slightly so persisted state hydration settles first.
    const initialTimer = window.setTimeout(() => check(true), 0);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [autoSyncEnabled, githubToken, autoPullFromCloudSync]);

  // Hydrate githubUser profile if a legacy persisted token exists without cached user info
  useEffect(() => {
    const cleaned = githubToken.trim();
    if (!cleaned || githubUser) return;
    let cancelled = false;
    void fetchAuthenticatedUser(cleaned)
      .then((user) => {
        if (!cancelled) {
          setGithubAuth(cleaned, user);
        }
      })
      .catch((err) => {
        if (!cancelled && err instanceof GitHubApiError && err.status === 401) {
          setTokenInvalid(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [githubToken, githubUser, setGithubAuth, setTokenInvalid]);

  // Sync theme to document root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Sync language to i18next & document lang
  useEffect(() => {
    if (i18n.language !== language) {
      void i18n.changeLanguage(language);
    }
    document.documentElement.lang = language;
  }, [language, i18n]);

  return (
    <TooltipProvider delay={200}>
      <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
        <Sidebar />

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-5xl px-6 py-7">
            {activeView === 'search' && (
              <div className="space-y-4">
                {/* 1. Lightweight Dimension Tabs */}
                <nav
                  aria-label="Search dimensions"
                  className="flex items-center gap-1 border-b border-border/60 pb-2.5"
                >
                  {DIMENSIONS.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = dimension === tab.id;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDimension(tab.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors',
                          isActive
                            ? 'bg-foreground/10 font-medium text-foreground'
                            : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                        )}
                      >
                        <Icon className="size-3.5 opacity-80" />
                        <span>{t(tab.labelKey)}</span>
                      </button>
                    );
                  })}
                </nav>

                {/* 2. Natural-Keyword Search Bar + Optional Advanced Syntax Bar */}
                <CommandBar
                  isFetching={queryResult.isFetching}
                  onForceRefresh={() => {
                    void queryResult.refetch();
                  }}
                  syntaxOpen={syntaxOpen}
                  onToggleSyntax={() => setSyntaxOpen((v) => !v)}
                />

                {/* 3. Visual Filter Chips + "+ Add Filter" Popover */}
                <QuickFilterBar onOpenSyntax={() => setSyntaxOpen(true)} />

                {/* 4. GitHub Search Results List */}
                <div className="pt-1">
                  <SearchResults queryResult={queryResult} />
                </div>
              </div>
            )}

            {activeView === 'saved' && <SavedCommandsView />}
            {activeView === 'bookmarks' && <BookmarksView />}
          </div>
        </main>

        <SettingsModal />
        <CommandPalette />
        <CompareDrawer />
      </div>
    </TooltipProvider>
  );
}
