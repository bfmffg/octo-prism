import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Clock,
  ExternalLink,
  Folder,
  FolderPlus,
  GitCompareArrows,
  GitFork,
  GitPullRequest,
  KeyRound,
  Loader2,
  MessageSquare,
  Scale,
  SearchX,
  Sparkles,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import {
  appendLabelQualifier,
  appendTopicQualifier,
} from '@/features/query-builder/query-parser';
import {
  formatCompactNumber,
  formatRelativeTime,
  formatResetCountdown,
} from '@/lib/date';
import {
  AiClientError,
  summarizeAndCategorizeRepo,
  type RepoAiSuggestion,
} from '@/lib/ai-client';
import {
  extractRepoNameFromApiUrl,
  fetchRepoReadme,
  GitHubApiError,
  searchGitHub,
  type GitHubIssueItem,
  type GitHubRepoItem,
  type GitHubUserItem,
} from '@/lib/github-api';
import {
  useWorkbenchStore,
  type BookmarkedItem,
} from '@/store/useWorkbenchStore';

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  Rust: '#dea584',
  Go: '#00ADD8',
  Java: '#b07219',
  'C++': '#f34b7d',
  C: '#555555',
  Swift: '#F05138',
  Kotlin: '#A97BFF',
  Ruby: '#701516',
  PHP: '#4F5D95',
  Shell: '#89e051',
  Vue: '#41b883',
  Svelte: '#ff3e00',
  Zig: '#ec915c',
};

export function useGitHubSearchQuery() {
  const dimension = useWorkbenchStore((s) => s.dimension);
  const executedQuery = useWorkbenchStore((s) => s.executedQuery);
  const sort = useWorkbenchStore((s) => s.sort);
  const order = useWorkbenchStore((s) => s.order);
  const page = useWorkbenchStore((s) => s.page);
  const githubToken = useWorkbenchStore((s) => s.githubToken);
  const setRateLimit = useWorkbenchStore((s) => s.setRateLimit);
  const setTokenInvalid = useWorkbenchStore((s) => s.setTokenInvalid);

  const trimmedToken = githubToken.trim();

  return useQuery({
    queryKey: ['github-search', dimension, executedQuery, sort, order, page, trimmedToken],
    queryFn: async ({ signal }) => {
      try {
        const res = await searchGitHub({
          dimension,
          query: executedQuery,
          sort,
          order,
          page,
          perPage: 20,
          token: trimmedToken,
          signal,
          onRateLimit: setRateLimit,
        });
        if (trimmedToken) {
          setTokenInvalid(false);
        }
        return res;
      } catch (err) {
        if (
          trimmedToken &&
          err instanceof GitHubApiError &&
          (err.status === 401 || err.isAuthRequired)
        ) {
          setTokenInvalid(true);
        }
        throw err;
      }
    },
    enabled: Boolean(executedQuery.trim()),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 15,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function SearchResults({
  queryResult,
}: {
  queryResult: ReturnType<typeof useGitHubSearchQuery>;
}) {
  const { t } = useTranslation();
  const dimension = useWorkbenchStore((s) => s.dimension);
  const executedQuery = useWorkbenchStore((s) => s.executedQuery);
  const githubToken = useWorkbenchStore((s) => s.githubToken);
  const language = useWorkbenchStore((s) => s.language);
  const page = useWorkbenchStore((s) => s.page);
  const setPage = useWorkbenchStore((s) => s.setPage);
  const activeCommandId = useWorkbenchStore((s) => s.activeCommandId);
  const newRadarIds = useWorkbenchStore((s) => s.newRadarIds);
  const recordCommandSnapshot = useWorkbenchStore((s) => s.recordCommandSnapshot);
  const openSettingsToGitHub = useWorkbenchStore((s) => s.openSettingsToGitHub);
  const clearGithubAuth = useWorkbenchStore((s) => s.clearGithubAuth);

  const data = queryResult.data;
  const items = data?.items ?? [];

  // Record radar diff snapshot once per active saved command page-1 fetch
  const lastSnapshotKeyRef = useRef<string>('');
  useEffect(() => {
    if (!activeCommandId || page !== 1 || !data || queryResult.isFetching) return;
    const itemIds = data.items.map((item) => {
      if (dimension === 'repositories') return `repo:${item.id}`;
      if (dimension === 'issues') return `issue:${item.id}`;
      return `user:${item.id}`;
    });
    const key = `${activeCommandId}:${data.items[0]?.id ?? 'empty'}:${itemIds.length}`;
    if (lastSnapshotKeyRef.current === key) return;
    lastSnapshotKeyRef.current = key;
    recordCommandSnapshot(activeCommandId, itemIds);
  }, [activeCommandId, page, data, queryResult.isFetching, dimension, recordCommandSnapshot]);

  if (!executedQuery.trim()) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 px-6 py-16 text-center">
        <p className="text-xs text-muted-foreground">{t('results.idleTitle')}</p>
      </div>
    );
  }

  // Loading Skeleton
  if (queryResult.isPending) {
    return (
      <div className="overflow-hidden rounded-xl border border-border/60 bg-card/30 divide-y divide-border/60">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-2.5 px-4 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-5 rounded-full" />
                <Skeleton className="h-4 w-48" />
              </div>
              <Skeleton className="h-6 w-14 rounded-md" />
            </div>
            <Skeleton className="h-3.5 w-4/5" />
            <div className="flex items-center gap-3 pt-1">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Error states (401 Auth, Rate limit, or generic)
  if (queryResult.isError) {
    const err = queryResult.error;
    const isAuthError =
      err instanceof GitHubApiError && (err.status === 401 || err.isAuthRequired);
    const isRateLimit = err instanceof GitHubApiError && err.isRateLimit;
    const resetTime =
      err instanceof GitHubApiError && err.rateLimit
        ? formatResetCountdown(err.rateLimit.reset, language)
        : null;

    if (isAuthError) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-14 text-center">
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
            <KeyRound className="size-4" />
          </div>
          <h3 className="text-sm font-medium text-foreground">
            {t('results.authErrorTitle')}
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
            {t('results.authErrorDesc')}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <Button
              size="sm"
              className="h-8 rounded-lg px-3 text-xs"
              onClick={() => openSettingsToGitHub()}
            >
              {t('results.authErrorSettings')}
            </Button>
            {githubToken.trim() && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 rounded-lg px-3 text-xs"
                onClick={() => clearGithubAuth()}
              >
                {t('results.authErrorClear')}
              </Button>
            )}
          </div>
        </div>
      );
    }

    if (isRateLimit) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/5 px-6 py-14 text-center">
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-500">
            <Clock className="size-4" />
          </div>
          <h3 className="text-sm font-medium text-foreground">
            {t('results.rateLimitTitle')}
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
            {t('results.rateLimitDesc')}
            {resetTime ? ` (${resetTime})` : ''}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <Button
              size="sm"
              className="h-8 rounded-lg px-3 text-xs"
              onClick={() => openSettingsToGitHub()}
            >
              {t('results.rateLimitAction')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-lg px-3 text-xs"
              onClick={() => queryResult.refetch()}
            >
              {t('results.retry')}
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-14 text-center">
        <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
          <AlertTriangle className="size-4" />
        </div>
        <h3 className="text-sm font-medium text-foreground">{t('results.errorTitle')}</h3>
        <p className="mt-1.5 max-w-md font-mono text-xs text-muted-foreground">
          {err instanceof Error ? err.message : String(err)}
        </p>
        <Button
          size="sm"
          variant="outline"
          className="mt-4 h-8 rounded-lg px-3 text-xs"
          onClick={() => queryResult.refetch()}
        >
          {t('results.retry')}
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border/60 bg-card/30 px-6 py-16 text-center">
        <SearchX className="mb-3 size-8 text-muted-foreground/60" />
        <h3 className="text-sm font-medium text-foreground">{t('results.emptyTitle')}</h3>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          {t('results.emptyDesc')}
        </p>
      </div>
    );
  }

  const totalPages = Math.min(50, Math.ceil((data?.total_count ?? 0) / 20)); // GitHub Search API caps at 1000 results
  const newRadarSet = new Set(newRadarIds);

  return (
    <div className="space-y-3">
      {/* Subtle result meta header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span>
            {t('results.totalCount', {
              count: (data?.total_count ?? 0).toLocaleString(),
            })}
          </span>
          {activeCommandId && newRadarIds.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              {t('radar.newFound', { count: newRadarIds.length })}
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] opacity-75">
          {t('results.showingPage', { page })}
          {totalPages > 1 ? ` / ${totalPages}` : ''}
        </span>
      </div>

      {/* Crisp divided list */}
      <div
        className={cn(
          'overflow-hidden rounded-xl border border-border/60 bg-card/40 divide-y divide-border/60 transition-opacity',
          queryResult.isFetching && 'opacity-70',
        )}
      >
        {dimension === 'repositories' &&
          (items as GitHubRepoItem[]).map((repo) => (
            <RepoRow
              key={repo.id}
              repo={repo}
              locale={language}
              isNew={newRadarSet.has(`repo:${repo.id}`)}
            />
          ))}

        {dimension === 'issues' &&
          (items as GitHubIssueItem[]).map((issue) => (
            <IssueRow
              key={issue.id}
              issue={issue}
              locale={language}
              isNew={newRadarSet.has(`issue:${issue.id}`)}
            />
          ))}

        {dimension === 'users' &&
          (items as GitHubUserItem[]).map((user) => (
            <UserRow
              key={user.id}
              user={user}
              isNew={newRadarSet.has(`user:${user.id}`)}
            />
          ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || queryResult.isFetching}
            onClick={() => setPage(Math.max(1, page - 1))}
            className="h-8 gap-1 rounded-lg border-border/60 text-xs"
          >
            <ChevronLeft className="size-3.5" />
            {t('results.prevPage')}
          </Button>
          <span className="font-mono text-xs text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages || queryResult.isFetching}
            onClick={() => setPage(page + 1)}
            className="h-8 gap-1 rounded-lg border-border/60 text-xs"
          >
            {t('results.nextPage')}
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}

function RepoRow({
  repo,
  locale,
  isNew,
}: {
  repo: GitHubRepoItem;
  locale: 'zh-CN' | 'en-US';
  isNew?: boolean;
}) {
  const { t } = useTranslation();
  const query = useWorkbenchStore((s) => s.query);
  const executeQuery = useWorkbenchStore((s) => s.executeQuery);
  const compareRepos = useWorkbenchStore((s) => s.compareRepos);
  const toggleCompareRepo = useWorkbenchStore((s) => s.toggleCompareRepo);

  const isSelectedForCompare = compareRepos.some((r) => r.id === repo.id);
  const compareFull = compareRepos.length >= 4 && !isSelectedForCompare;

  const langColor = repo.language ? LANGUAGE_COLORS[repo.language] ?? '#8b949e' : null;

  const handleTopicClick = (topic: string) => {
    const next = appendTopicQualifier(query, topic);
    if (next !== query) {
      executeQuery(next);
    }
  };

  return (
    <article className="group flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <img
            src={repo.owner.avatar_url}
            alt={repo.owner.login}
            className="size-4.5 shrink-0 rounded-full border border-border/60"
            loading="lazy"
          />
          <a
            href={repo.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate text-[14px] font-medium text-foreground hover:underline underline-offset-4"
          >
            <span className="font-normal text-muted-foreground">{repo.owner.login}/</span>
            <span>{repo.name}</span>
          </a>
          {repo.archived && (
            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-500">
              Archived
            </span>
          )}
          {isNew && (
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
              {t('radar.newBadge')}
            </span>
          )}
        </div>

        {repo.description && (
          <p className="line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
            {repo.description}
          </p>
        )}

        {repo.topics && repo.topics.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {repo.topics.slice(0, 5).map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => handleTopicClick(topic)}
                title={t('results.clickToFilterTopic', { topic })}
                className="cursor-pointer rounded-md border border-border/50 bg-muted/40 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/80 hover:text-foreground"
              >
                {topic}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
          {repo.language && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: langColor ?? '#8b949e' }}
              />
              {repo.language}
            </span>
          )}
          <span className="inline-flex items-center gap-1 font-mono text-[11.5px]">
            <Star className="size-3.5 text-amber-500/80" />
            {formatCompactNumber(repo.stargazers_count)}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[11.5px]">
            <GitFork className="size-3.5 opacity-70" />
            {formatCompactNumber(repo.forks_count)}
          </span>
          {repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' && (
            <span className="inline-flex items-center gap-1 text-[11.5px]">
              <Scale className="size-3 opacity-70" />
              {repo.license.spdx_id}
            </span>
          )}
          <span className="text-[11.5px] opacity-80">
            {t('results.pushed')} {formatRelativeTime(repo.pushed_at, locale)}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={compareFull}
          onClick={() => toggleCompareRepo(repo)}
          title={
            isSelectedForCompare
              ? t('compare.removeFromCompare')
              : compareFull
                ? t('compare.limitReached')
                : t('compare.addToCompare')
          }
          className={cn(
            'text-muted-foreground hover:text-foreground',
            isSelectedForCompare &&
              'bg-amber-500/15 text-amber-600 hover:bg-amber-500/20 hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-400',
          )}
        >
          <GitCompareArrows className="size-3.5" />
        </Button>
        <BookmarkActionButton
          item={{
            id: `repo:${repo.id}`,
            type: 'repo',
            title: repo.full_name,
            subtitle: repo.description ?? '',
            url: repo.html_url,
            avatarUrl: repo.owner.avatar_url,
            language: repo.language,
            stars: repo.stargazers_count,
          }}
        />
      </div>
    </article>
  );
}

function IssueRow({
  issue,
  locale,
  isNew,
}: {
  issue: GitHubIssueItem;
  locale: 'zh-CN' | 'en-US';
  isNew?: boolean;
}) {
  const { t } = useTranslation();
  const query = useWorkbenchStore((s) => s.query);
  const executeQuery = useWorkbenchStore((s) => s.executeQuery);

  const isPr = Boolean(issue.pull_request);
  const repoFullName = extractRepoNameFromApiUrl(issue.repository_url);
  const isUnassigned = !issue.assignee && (!issue.assignees || issue.assignees.length === 0);

  const handleLabelClick = (labelName: string) => {
    const next = appendLabelQualifier(query, labelName);
    if (next !== query) {
      executeQuery(next);
    }
  };

  return (
    <article className="group flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {isPr ? (
            <GitPullRequest className="size-3.5 shrink-0 text-violet-500" />
          ) : issue.state === 'open' ? (
            <CircleDot className="size-3.5 shrink-0 text-emerald-500" />
          ) : (
            <CheckCircle2 className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span className="truncate font-mono text-[11.5px]">{repoFullName}</span>
          <span className="font-mono text-[11px] opacity-65">#{issue.number}</span>
          {isUnassigned && (
            <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-600 dark:text-emerald-400">
              {t('results.unassignedBadge')}
            </span>
          )}
          {isNew && (
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
              {t('radar.newBadge')}
            </span>
          )}
        </div>

        <a
          href={issue.html_url}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-[14px] font-medium leading-snug text-foreground hover:underline underline-offset-4"
        >
          {issue.title}
        </a>

        {issue.labels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {issue.labels.slice(0, 6).map((label) => (
              <button
                key={label.id ?? label.name}
                type="button"
                onClick={() => handleLabelClick(label.name)}
                title={t('results.clickToFilterLabel', { label: label.name })}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[11px] text-foreground/85 transition-colors hover:border-foreground/30 hover:bg-muted/80 hover:text-foreground"
              >
                {label.color && (
                  <span
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: `#${label.color}` }}
                  />
                )}
                {label.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <img
              src={issue.user.avatar_url}
              alt={issue.user.login}
              className="size-4 rounded-full border border-border/60"
              loading="lazy"
            />
            {issue.user.login}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[11.5px]">
            <MessageSquare className="size-3 opacity-70" />
            {issue.comments}
          </span>
          <span className="text-[11.5px] opacity-80">
            {t('results.created')} {formatRelativeTime(issue.created_at, locale)}
          </span>
        </div>
      </div>

      <BookmarkActionButton
        item={{
          id: `issue:${issue.id}`,
          type: 'issue',
          title: issue.title,
          subtitle: `${repoFullName} #${issue.number}`,
          url: issue.html_url,
          avatarUrl: issue.user.avatar_url,
        }}
      />
    </article>
  );
}

function UserRow({ user, isNew }: { user: GitHubUserItem; isNew?: boolean }) {
  const { t } = useTranslation();

  return (
    <article className="group flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30">
      <div className="flex min-w-0 items-center gap-3">
        <img
          src={user.avatar_url}
          alt={user.login}
          className="size-9 shrink-0 rounded-full border border-border/60"
          loading="lazy"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <a
              href={user.html_url}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate text-sm font-medium text-foreground hover:underline underline-offset-4"
            >
              @{user.login}
            </a>
            <span className="inline-flex items-center gap-1 rounded border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
              <UserIcon className="size-2.5" />
              {user.type}
            </span>
            {isNew && (
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                {t('radar.newBadge')}
              </span>
            )}
          </div>
          <p className="truncate font-mono text-xs text-muted-foreground">{user.html_url}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <a
          href={user.html_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-border/60 px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <span>{t('results.viewOnGitHub')}</span>
          <ExternalLink className="size-3" />
        </a>
        <BookmarkActionButton
          item={{
            id: `user:${user.id}`,
            type: 'user',
            title: `@${user.login}`,
            subtitle: user.type,
            url: user.html_url,
            avatarUrl: user.avatar_url,
          }}
        />
      </div>
    </article>
  );
}

function BookmarkActionButton({
  item,
}: {
  item: Omit<BookmarkedItem, 'savedAt'>;
}) {
  const { t } = useTranslation();
  const bookmarks = useWorkbenchStore((s) => s.bookmarks);
  const bookmarkFolders = useWorkbenchStore((s) => s.bookmarkFolders);
  const upsertBookmark = useWorkbenchStore((s) => s.upsertBookmark);
  const updateBookmark = useWorkbenchStore((s) => s.updateBookmark);
  const removeBookmark = useWorkbenchStore((s) => s.removeBookmark);
  const createBookmarkFolder = useWorkbenchStore((s) => s.createBookmarkFolder);
  const githubToken = useWorkbenchStore((s) => s.githubToken);
  const language = useWorkbenchStore((s) => s.language);
  const aiBaseUrl = useWorkbenchStore((s) => s.aiBaseUrl);
  const aiModel = useWorkbenchStore((s) => s.aiModel);
  const aiApiKey = useWorkbenchStore((s) => s.aiApiKey);
  const openSettingsToAi = useWorkbenchStore((s) => s.openSettingsToAi);

  const existing = bookmarks.find((b) => b.id === item.id);
  const isBookmarked = Boolean(existing);
  const isAiConfigured = Boolean(
    aiBaseUrl.trim() && aiModel.trim() && aiApiKey.trim(),
  );

  const [open, setOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<{
    summary: string;
    suggestedFolder: string;
    matchedFolderId: string | null;
    useSuggestedFolder: boolean;
    tagsInput: string;
    noteInput: string;
  } | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && !isBookmarked) {
      upsertBookmark({ ...item, folderId: null });
    }
    if (!nextOpen) {
      setAiError(null);
      setAiDraft(null);
    }
    setOpen(nextOpen);
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createBookmarkFolder(newFolderName);
    if (created) {
      updateBookmark(item.id, { folderId: created.id });
      setNewFolderName('');
    }
  };

  const handleAiSummarize = async () => {
    if (!isAiConfigured) {
      setOpen(false);
      openSettingsToAi();
      return;
    }
    if (aiLoading) return;

    setAiLoading(true);
    setAiError(null);

    try {
      let readmeRaw = '';
      try {
        readmeRaw = await fetchRepoReadme(item.title, githubToken);
      } catch {
        // Fallback gracefully to repo title + description if README fetch fails
        readmeRaw = '';
      }

      const suggestion: RepoAiSuggestion = await summarizeAndCategorizeRepo({
        config: {
          baseUrl: aiBaseUrl,
          model: aiModel,
          apiKey: aiApiKey,
        },
        repoFullName: item.title,
        repoDescription: item.subtitle,
        repoLanguage: item.language,
        readmeRaw,
        existingFolders: bookmarkFolders.map((f) => f.name),
        uiLanguage: language,
      });

      const matched = bookmarkFolders.find(
        (f) => f.name.trim().toLowerCase() === suggestion.suggestedFolder.trim().toLowerCase(),
      );

      setAiDraft({
        summary: suggestion.summary,
        suggestedFolder: suggestion.suggestedFolder,
        matchedFolderId: matched?.id ?? null,
        useSuggestedFolder: Boolean(suggestion.suggestedFolder),
        tagsInput: suggestion.tags.join(', '),
        noteInput: suggestion.note,
      });
    } catch (err) {
      if (err instanceof AiClientError) {
        const msg =
          err.code === 'CORS_OR_NETWORK'
            ? t('settings.aiErrCors')
            : err.code === 'AUTH_FAILED'
              ? t('settings.aiErrAuth')
              : err.code === 'RATE_LIMIT'
                ? t('settings.aiErrRateLimit')
                : err.code === 'INVALID_URL'
                  ? t('settings.aiErrInvalidUrl')
                  : t('settings.aiErrGeneric');
        setAiError(msg);
      } else {
        setAiError(t('settings.aiErrGeneric'));
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiDraft) return;

    let targetFolderId: string | null | undefined = existing?.folderId;
    if (aiDraft.useSuggestedFolder && aiDraft.suggestedFolder.trim()) {
      if (aiDraft.matchedFolderId) {
        targetFolderId = aiDraft.matchedFolderId;
      } else {
        const created = createBookmarkFolder(aiDraft.suggestedFolder.trim());
        if (created) {
          targetFolderId = created.id;
        }
      }
    }

    const parsedTags = aiDraft.tagsInput
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);

    updateBookmark(item.id, {
      ...(targetFolderId !== undefined ? { folderId: targetFolderId } : {}),
      tags: parsedTags,
      note: aiDraft.noteInput.trim(),
    });
    setAiDraft(null);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            title={isBookmarked ? t('results.bookmarked') : t('results.bookmark')}
            className={cn(
              'shrink-0 text-muted-foreground hover:text-foreground',
              isBookmarked && 'text-amber-500 hover:text-amber-500',
            )}
          >
            <Bookmark className={cn('size-3.5', isBookmarked && 'fill-current')} />
          </Button>
        }
      />
      <PopoverContent align="end" className="w-72 space-y-2.5 p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-foreground">
            {t('results.bookmarkPopoverTitle')}
          </span>
          <button
            type="button"
            onClick={() => {
              removeBookmark(item.id);
              setOpen(false);
            }}
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-3" />
            {t('results.bookmarkRemove')}
          </button>
        </div>

        {/* Optional AI Summarize & Categorize trigger (Repositories only) */}
        {item.type === 'repo' && !aiDraft && (
          <div className="space-y-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAiSummarize}
              disabled={aiLoading}
              className="h-7 w-full justify-center gap-1.5 rounded-lg border-amber-500/30 bg-amber-500/[0.06] text-xs text-amber-600 hover:bg-amber-500/15 hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-300"
            >
              {aiLoading ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Sparkles className="size-3" />
              )}
              <span>
                {aiLoading ? t('results.aiSummarizing') : t('results.aiSummarizeBtn')}
              </span>
            </Button>
            {aiError && (
              <p className="flex items-start gap-1 text-[11px] leading-relaxed text-destructive">
                <AlertCircle className="mt-0.5 size-3 shrink-0" />
                <span>{aiError}</span>
              </p>
            )}
          </div>
        )}

        {/* AI Suggestion Review & Confirm Form */}
        {aiDraft ? (
          <form onSubmit={handleApplyAiDraft} className="space-y-2.5">
            {aiDraft.summary && (
              <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.05] px-2.5 py-2 text-[11.5px] leading-relaxed text-foreground">
                <div className="mb-1 flex items-center gap-1 text-[10.5px] font-medium text-amber-600 dark:text-amber-400">
                  <Sparkles className="size-3" />
                  <span>{t('results.aiSummaryTitle')}</span>
                </div>
                <p>{aiDraft.summary}</p>
              </div>
            )}

            {aiDraft.suggestedFolder && (
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border/60 bg-muted/30 px-2 py-1.5 text-[11.5px] text-foreground">
                <input
                  type="checkbox"
                  checked={aiDraft.useSuggestedFolder}
                  onChange={(e) =>
                    setAiDraft((prev) =>
                      prev ? { ...prev, useSuggestedFolder: e.target.checked } : prev,
                    )
                  }
                  className="size-3.5 rounded border-border accent-foreground"
                />
                <span className="truncate">
                  {aiDraft.matchedFolderId
                    ? t('results.aiMatchedFolder', { name: aiDraft.suggestedFolder })
                    : t('results.aiCreateAndUseFolder', { name: aiDraft.suggestedFolder })}
                </span>
              </label>
            )}

            <Input
              value={aiDraft.tagsInput}
              onChange={(e) =>
                setAiDraft((prev) =>
                  prev ? { ...prev, tagsInput: e.target.value } : prev,
                )
              }
              placeholder={t('results.bookmarkTagsPlaceholder')}
              className="h-7 text-xs"
            />

            <textarea
              value={aiDraft.noteInput}
              onChange={(e) =>
                setAiDraft((prev) =>
                  prev ? { ...prev, noteInput: e.target.value } : prev,
                )
              }
              rows={2}
              placeholder={t('results.bookmarkNotePlaceholder')}
              className="w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-xs text-foreground outline-none focus-visible:border-ring dark:bg-input/30"
            />

            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => setAiDraft(null)}
              >
                {t('results.aiDiscardSuggestion')}
              </Button>
              <Button type="submit" size="xs">
                {t('results.aiApplySuggestion')}
              </Button>
            </div>
          </form>
        ) : (
          <>
            {/* Folder selector list */}
            <div className="max-h-36 space-y-0.5 overflow-y-auto">
              <button
                type="button"
                onClick={() => updateBookmark(item.id, { folderId: null })}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors',
                  !existing?.folderId
                    ? 'bg-foreground/10 font-medium text-foreground'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                )}
              >
                <span className="flex items-center gap-2 truncate">
                  <Folder className="size-3.5 opacity-70" />
                  {t('bookmarksView.uncategorized')}
                </span>
                {!existing?.folderId && <Check className="size-3" />}
              </button>

              {bookmarkFolders.map((folder) => {
                const selected = existing?.folderId === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => updateBookmark(item.id, { folderId: folder.id })}
                    className={cn(
                      'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors',
                      selected
                        ? 'bg-foreground/10 font-medium text-foreground'
                        : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                    )}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Folder className="size-3.5 opacity-70" />
                      <span className="truncate">{folder.name}</span>
                    </span>
                    {selected && <Check className="size-3 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Inline new folder */}
            <form onSubmit={handleCreateFolder} className="flex items-center gap-1">
              <Input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={t('results.bookmarkNewFolderPlaceholder')}
                className="h-7 text-xs"
              />
              <Button
                type="submit"
                size="icon-sm"
                variant="outline"
                disabled={!newFolderName.trim()}
                className="h-7 w-7 shrink-0"
              >
                <FolderPlus className="size-3.5" />
              </Button>
            </form>

            {/* Quick note input */}
            <Input
              value={existing?.note ?? ''}
              onChange={(e) => updateBookmark(item.id, { note: e.target.value })}
              placeholder={t('results.bookmarkNotePlaceholder')}
              className="h-7 text-xs"
            />
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
