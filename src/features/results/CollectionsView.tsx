import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bookmark,
  ExternalLink,
  Play,
  Star,
  TerminalSquare,
  Trash2,
} from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { formatCompactNumber } from '@/lib/date';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

export function SavedCommandsView() {
  const { t } = useTranslation();
  const savedCommands = useWorkbenchStore((s) => s.savedCommands);
  const loadSavedCommand = useWorkbenchStore((s) => s.loadSavedCommand);
  const deleteSavedCommand = useWorkbenchStore((s) => s.deleteSavedCommand);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          {t('savedView.title')}
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">{t('savedView.desc')}</p>
      </div>

      {savedCommands.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 px-6 py-16 text-center">
          <TerminalSquare className="mb-3 size-7 text-muted-foreground/50" />
          <h3 className="text-sm font-medium text-foreground">
            {t('savedView.emptyTitle')}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {t('savedView.emptyDesc')}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/60 bg-card/40 divide-y divide-border/60">
          {savedCommands.map((cmd) => (
            <div
              key={cmd.id}
              className="flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground">{cmd.title}</span>
                  <span className="rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
                    {t(`tabs.${cmd.dimension}`)}
                  </span>
                </div>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  {cmd.query}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => loadSavedCommand(cmd)}
                  className="h-7 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs"
                >
                  <Play className="size-3" />
                  {t('savedView.loadAndRun')}
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => deleteSavedCommand(cmd.id)}
                  className="text-muted-foreground hover:text-destructive"
                  title={t('savedView.delete')}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function BookmarksView() {
  const { t } = useTranslation();
  const bookmarks = useWorkbenchStore((s) => s.bookmarks);
  const removeBookmark = useWorkbenchStore((s) => s.removeBookmark);
  const [filter, setFilter] = useState<'all' | 'repo' | 'issue' | 'user'>('all');

  const filtered =
    filter === 'all' ? bookmarks : bookmarks.filter((item) => item.type === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            {t('bookmarksView.title')}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">{t('bookmarksView.desc')}</p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-card/40 p-0.5">
          {(['all', 'repo', 'issue', 'user'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs transition-colors',
                filter === tab
                  ? 'bg-foreground/10 font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab === 'all'
                ? t('bookmarksView.all')
                : tab === 'repo'
                  ? t('bookmarksView.repos')
                  : tab === 'issue'
                    ? t('bookmarksView.issues')
                    : t('bookmarksView.users')}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 px-6 py-16 text-center">
          <Bookmark className="mb-3 size-7 text-muted-foreground/50" />
          <h3 className="text-sm font-medium text-foreground">
            {t('bookmarksView.emptyTitle')}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {t('bookmarksView.emptyDesc')}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/60 bg-card/40 divide-y divide-border/60">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30"
            >
              <div className="flex min-w-0 items-start gap-3">
                {item.avatarUrl && (
                  <img
                    src={item.avatarUrl}
                    alt={item.title}
                    className="mt-0.5 size-6 shrink-0 rounded-full border border-border/60"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:underline underline-offset-4"
                  >
                    <span className="truncate">{item.title}</span>
                    <ExternalLink className="size-3 shrink-0 opacity-60" />
                  </a>
                  {item.subtitle && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {item.subtitle}
                    </p>
                  )}
                  {(item.language || typeof item.stars === 'number') && (
                    <div className="flex items-center gap-3 text-[11.5px] text-muted-foreground">
                      {item.language && <span>{item.language}</span>}
                      {typeof item.stars === 'number' && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Star className="size-3 text-amber-500/80" />
                          {formatCompactNumber(item.stars)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => removeBookmark(item.id)}
                className="shrink-0 text-muted-foreground hover:text-destructive"
                title={t('bookmarksView.remove')}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
