import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  Loader2,
  Sparkles,
  Star,
} from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import {
  summarizeAndCategorizeRepo,
} from '@/lib/ai-client';
import { formatCompactNumber } from '@/lib/date';
import {
  fetchAuthenticatedUserStars,
  fetchRepoReadme,
  GitHubApiError,
  type GitHubRepoItem,
} from '@/lib/github-api';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

export function StarsImportModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const githubToken = useWorkbenchStore((s) => s.githubToken);
  const bookmarks = useWorkbenchStore((s) => s.bookmarks);
  const bookmarkFolders = useWorkbenchStore((s) => s.bookmarkFolders);
  const importBookmarkedRepos = useWorkbenchStore((s) => s.importBookmarkedRepos);
  const openSettingsToGitHub = useWorkbenchStore((s) => s.openSettingsToGitHub);
  const openSettingsToAi = useWorkbenchStore((s) => s.openSettingsToAi);
  const language = useWorkbenchStore((s) => s.language);
  const aiBaseUrl = useWorkbenchStore((s) => s.aiBaseUrl);
  const aiModel = useWorkbenchStore((s) => s.aiModel);
  const aiApiKey = useWorkbenchStore((s) => s.aiApiKey);
  const setRateLimit = useWorkbenchStore((s) => s.setRateLimit);

  const hasToken = Boolean(githubToken.trim());
  const isAiConfigured = Boolean(
    aiBaseUrl.trim() && aiModel.trim() && aiApiKey.trim(),
  );

  const existingBookmarkIds = new Set(bookmarks.map((b) => b.id));

  const [fetchedRepos, setFetchedRepos] = useState<GitHubRepoItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingStars, setLoadingStars] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [useAiBatch, setUseAiBatch] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; current: string }>({
    done: 0,
    total: 0,
    current: '',
  });
  const [resultCount, setResultCount] = useState<number | null>(null);
  const cancelRef = useRef(false);

  const handleFetchStars = async (targetPage = 1) => {
    if (!hasToken || loadingStars) return;
    setLoadingStars(true);
    setError(null);
    setResultCount(null);
    try {
      const res = await fetchAuthenticatedUserStars({
        token: githubToken,
        page: targetPage,
        perPage: 50,
      });
      if (res.rateLimit) setRateLimit(res.rateLimit);

      const merged =
        targetPage === 1
          ? res.items
          : [
              ...fetchedRepos,
              ...res.items.filter(
                (item) => !fetchedRepos.some((prev) => prev.id === item.id),
              ),
            ];

      setFetchedRepos(merged);
      setPage(targetPage);
      setHasMore(res.hasMore);

      // Auto-select newly fetched repos that aren't already bookmarked
      setSelectedIds((prev) => {
        const next = targetPage === 1 ? new Set<number>() : new Set(prev);
        for (const repo of res.items) {
          if (!existingBookmarkIds.has(`repo:${repo.id}`)) {
            next.add(repo.id);
          }
        }
        return next;
      });
    } catch (err) {
      if (err instanceof GitHubApiError) {
        setError(err.message);
      } else {
        setError(t('starsImport.fetchError'));
      }
    } finally {
      setLoadingStars(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectableRepos = fetchedRepos.filter(
    (repo) => !existingBookmarkIds.has(`repo:${repo.id}`),
  );

  const toggleSelectAll = () => {
    if (selectedIds.size === selectableRepos.length && selectableRepos.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableRepos.map((r) => r.id)));
    }
  };

  const handleImport = async () => {
    const targets = selectableRepos.filter((r) => selectedIds.has(r.id));
    if (targets.length === 0 || importing) return;

    cancelRef.current = false;
    setImporting(true);
    setError(null);
    setResultCount(null);

    const existingFolders = bookmarkFolders.map((f) => f.name);
    const shouldRunAi = useAiBatch && isAiConfigured;

    const prepared: Array<{
      id: string;
      type: 'repo';
      title: string;
      subtitle: string;
      url: string;
      avatarUrl: string;
      language: string | null;
      stars: number;
      note?: string;
      tags?: string[];
      suggestedFolderName?: string;
    }> = [];

    for (let i = 0; i < targets.length; i++) {
      if (cancelRef.current) break;
      const repo = targets[i];
      setProgress({ done: i, total: targets.length, current: repo.full_name });

      let note: string | undefined;
      let tags: string[] | undefined;
      let suggestedFolderName: string | undefined;

      if (shouldRunAi) {
        try {
          const readme = await fetchRepoReadme(repo.full_name, githubToken);
          const ai = await summarizeAndCategorizeRepo({
            config: {
              baseUrl: aiBaseUrl,
              model: aiModel,
              apiKey: aiApiKey,
            },
            repoFullName: repo.full_name,
            repoDescription: repo.description ?? undefined,
            repoLanguage: repo.language,
            readmeRaw: readme,
            existingFolders,
            uiLanguage: language,
          });
          note = ai.note || ai.summary;
          tags = ai.tags;
          suggestedFolderName = ai.suggestedFolder || undefined;
          if (
            suggestedFolderName &&
            !existingFolders.some(
              (f) => f.toLowerCase() === suggestedFolderName!.toLowerCase(),
            )
          ) {
            existingFolders.push(suggestedFolderName);
          }
        } catch {
          // Gracefully still import the repo even if AI fails on one item
          note = undefined;
          tags = repo.topics?.slice(0, 3);
        }
      } else {
        tags = repo.topics?.slice(0, 3);
      }

      prepared.push({
        id: `repo:${repo.id}`,
        type: 'repo',
        title: repo.full_name,
        subtitle: repo.description ?? '',
        url: repo.html_url,
        avatarUrl: repo.owner.avatar_url,
        language: repo.language,
        stars: repo.stargazers_count,
        note,
        tags,
        suggestedFolderName,
      });

      setProgress({ done: i + 1, total: targets.length, current: repo.full_name });
    }

    const added = importBookmarkedRepos(prepared);
    setResultCount(added);
    setImporting(false);
    setSelectedIds(new Set());
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && importing) {
          cancelRef.current = true;
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[84vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Star className="size-4 text-amber-500" />
            {t('starsImport.title')}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t('starsImport.desc')}
          </DialogDescription>
        </DialogHeader>

        {!hasToken ? (
          <div className="my-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/20 px-6 py-10 text-center">
            <AlertCircle className="mb-2.5 size-6 text-amber-500" />
            <p className="text-sm font-medium text-foreground">
              {t('starsImport.needTokenTitle')}
            </p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              {t('starsImport.needTokenDesc')}
            </p>
            <Button
              size="sm"
              className="mt-4 h-8 rounded-lg px-3.5 text-xs"
              onClick={() => {
                onOpenChange(false);
                openSettingsToGitHub();
              }}
            >
              {t('starsImport.goSettings')}
            </Button>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            {/* Fetch bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2">
              <div className="text-xs text-muted-foreground">
                {fetchedRepos.length === 0
                  ? t('starsImport.readyHint')
                  : t('starsImport.loadedStats', {
                      total: fetchedRepos.length,
                      fresh: selectableRepos.length,
                    })}
              </div>
              <div className="flex items-center gap-1.5">
                {fetchedRepos.length > 0 && hasMore && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={loadingStars || importing}
                    onClick={() => void handleFetchStars(page + 1)}
                    className="h-7 rounded-md px-2.5 text-xs"
                  >
                    {loadingStars ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      t('starsImport.loadMore')
                    )}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={fetchedRepos.length === 0 ? 'default' : 'outline'}
                  disabled={loadingStars || importing}
                  onClick={() => void handleFetchStars(1)}
                  className="h-7 gap-1.5 rounded-md px-2.5 text-xs"
                >
                  {loadingStars ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Download className="size-3" />
                  )}
                  {fetchedRepos.length === 0
                    ? t('starsImport.fetchButton')
                    : t('starsImport.refreshButton')}
                </Button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {resultCount !== null && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5 shrink-0" />
                <span>{t('starsImport.successMessage', { count: resultCount })}</span>
              </div>
            )}

            {/* AI auto-categorize toggle */}
            {fetchedRepos.length > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/20 bg-amber-500/[0.04] px-3 py-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-3.5 shrink-0 text-amber-500" />
                  <div className="text-xs">
                    <div className="font-medium text-foreground">
                      {t('starsImport.aiToggleLabel')}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {isAiConfigured
                        ? t('starsImport.aiToggleDesc')
                        : t('starsImport.aiNotConfigured')}
                    </div>
                  </div>
                </div>
                {isAiConfigured ? (
                  <Switch
                    checked={useAiBatch}
                    onCheckedChange={setUseAiBatch}
                    disabled={importing}
                  />
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 rounded-md px-2.5 text-xs"
                    onClick={() => {
                      onOpenChange(false);
                      openSettingsToAi();
                    }}
                  >
                    {t('starsImport.setupAi')}
                  </Button>
                )}
              </div>
            )}

            {/* Import progress bar */}
            {importing && (
              <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="truncate font-medium text-foreground">
                    {t('starsImport.progressLabel', {
                      done: progress.done,
                      total: progress.total,
                    })}
                    {progress.current ? ` · ${progress.current}` : ''}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {progress.total > 0
                      ? Math.round((progress.done / progress.total) * 100)
                      : 0}
                    %
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-amber-500 transition-all duration-300"
                    style={{
                      width: `${
                        progress.total > 0
                          ? (progress.done / progress.total) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Stars list */}
            {fetchedRepos.length > 0 && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border/60">
                <div className="flex items-center justify-between border-b border-border/60 bg-muted/40 px-3 py-2 text-xs">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    disabled={importing || selectableRepos.length === 0}
                    className="font-medium text-foreground hover:underline underline-offset-4 disabled:opacity-50"
                  >
                    {selectedIds.size === selectableRepos.length &&
                    selectableRepos.length > 0
                      ? t('starsImport.unselectAll')
                      : t('starsImport.selectAll')}
                  </button>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {t('starsImport.selectedCount', { count: selectedIds.size })}
                  </span>
                </div>
                <div className="max-h-72 divide-y divide-border/50 overflow-y-auto">
                  {fetchedRepos.map((repo) => {
                    const alreadySaved = existingBookmarkIds.has(`repo:${repo.id}`);
                    const checked = selectedIds.has(repo.id);
                    return (
                      <label
                        key={repo.id}
                        className={cn(
                          'flex items-start gap-2.5 px-3 py-2.5 text-xs transition-colors',
                          alreadySaved
                            ? 'opacity-50 cursor-default'
                            : 'cursor-pointer hover:bg-muted/30',
                        )}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={alreadySaved || checked}
                          disabled={alreadySaved || importing}
                          onClick={() => toggleSelect(repo.id)}
                          className={cn(
                            'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border transition-colors',
                            alreadySaved || checked
                              ? 'border-foreground bg-foreground text-background'
                              : 'border-border bg-background',
                          )}
                        >
                          {(alreadySaved || checked) && <Check className="size-2.5" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium text-foreground">
                              {repo.full_name}
                            </span>
                            {alreadySaved && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {t('starsImport.alreadySaved')}
                              </span>
                            )}
                          </div>
                          {repo.description && (
                            <p className="mt-0.5 line-clamp-1 text-[11.5px] text-muted-foreground">
                              {repo.description}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-muted-foreground">
                          {repo.language && <span>{repo.language}</span>}
                          <span className="inline-flex items-center gap-0.5">
                            <Star className="size-3 text-amber-500/80" />
                            {formatCompactNumber(repo.stargazers_count)}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {importing ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                cancelRef.current = true;
              }}
              className="h-8 rounded-lg text-xs"
            >
              {t('starsImport.stop')}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-8 rounded-lg text-xs"
            >
              {t('starsImport.close')}
            </Button>
          )}
          {hasToken && fetchedRepos.length > 0 && (
            <Button
              size="sm"
              disabled={selectedIds.size === 0 || importing}
              onClick={() => void handleImport()}
              className="h-8 gap-1.5 rounded-lg text-xs"
            >
              {importing ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : useAiBatch && isAiConfigured ? (
                <Sparkles className="size-3.5" />
              ) : (
                <Download className="size-3.5" />
              )}
              {t('starsImport.importButton', { count: selectedIds.size })}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
