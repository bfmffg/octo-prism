import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BookMarked, CircleDot, Users } from 'lucide-react';
import { cn } from 'cn';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CommandBar } from '@/components/CommandBar';
import { CommandPalette } from '@/components/CommandPalette';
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
  type SearchDimension,
} from '@/lib/github-api';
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
  const autoSyncEnabled = useWorkbenchStore((s) => s.autoSyncEnabled);
  const lastLocalMutationAt = useWorkbenchStore((s) => s.lastLocalMutationAt);
  const pushToCloudSync = useWorkbenchStore((s) => s.pushToCloudSync);

  const queryResult = useGitHubSearchQuery();

  // 5-second debounced auto-sync when local collections/presets change
  useEffect(() => {
    if (!autoSyncEnabled || !githubToken.trim() || lastLocalMutationAt === 0) return;
    const timer = window.setTimeout(() => {
      void pushToCloudSync();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [autoSyncEnabled, githubToken, lastLocalMutationAt, pushToCloudSync]);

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
      .catch(() => {
        // leave error handling to search queries / settings modal
      });
    return () => {
      cancelled = true;
    };
  }, [githubToken, githubUser, setGithubAuth]);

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

                {/* 2. Live Syntax-Highlighted Command Bar */}
                <CommandBar
                  isFetching={queryResult.isFetching}
                  onForceRefresh={() => {
                    void queryResult.refetch();
                  }}
                />

                {/* 3. Single Compact Row of High-Frequency Filter Pills + More Filters */}
                <QuickFilterBar />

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
      </div>
    </TooltipProvider>
  );
}
