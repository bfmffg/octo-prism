import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ExternalLink,
  GitCompareArrows,
  GitFork,
  Loader2,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AiClientError,
  compareReposWithAi,
  type RepoComparisonAiResult,
} from '@/lib/ai-client';
import { formatCompactNumber, formatRelativeTime } from '@/lib/date';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

export function CompareDrawer() {
  const { t } = useTranslation();
  const compareRepos = useWorkbenchStore((s) => s.compareRepos);
  const compareDrawerOpen = useWorkbenchStore((s) => s.compareDrawerOpen);
  const setCompareDrawerOpen = useWorkbenchStore((s) => s.setCompareDrawerOpen);
  const removeCompareRepo = useWorkbenchStore((s) => s.removeCompareRepo);
  const clearCompareRepos = useWorkbenchStore((s) => s.clearCompareRepos);
  const language = useWorkbenchStore((s) => s.language);
  const aiBaseUrl = useWorkbenchStore((s) => s.aiBaseUrl);
  const aiModel = useWorkbenchStore((s) => s.aiModel);
  const aiApiKey = useWorkbenchStore((s) => s.aiApiKey);
  const openSettingsToAi = useWorkbenchStore((s) => s.openSettingsToAi);

  const isAiConfigured = Boolean(
    aiBaseUrl.trim() && aiModel.trim() && aiApiKey.trim(),
  );

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<RepoComparisonAiResult | null>(null);

  if (compareRepos.length === 0) return null;

  const maxStars = Math.max(...compareRepos.map((r) => r.stargazers_count));
  const maxForks = Math.max(...compareRepos.map((r) => r.forks_count));
  const latestPushMs = Math.max(
    ...compareRepos.map((r) => new Date(r.pushed_at).getTime()),
  );

  const handleRunAiCompare = async () => {
    if (!isAiConfigured) {
      setCompareDrawerOpen(false);
      openSettingsToAi();
      return;
    }
    if (compareRepos.length < 2 || aiLoading) return;

    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    try {
      const result = await compareReposWithAi({
        config: {
          baseUrl: aiBaseUrl,
          model: aiModel,
          apiKey: aiApiKey,
        },
        repos: compareRepos.map((r) => ({
          fullName: r.full_name,
          description: r.description,
          language: r.language,
          stars: r.stargazers_count,
          forks: r.forks_count,
          openIssues: r.open_issues_count,
          license: r.license?.spdx_id ?? null,
          archived: r.archived,
          pushedAt: r.pushed_at,
          topics: r.topics ?? [],
        })),
        uiLanguage: language,
      });
      setAiResult(result);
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

  return (
    <>
      {/* Floating bottom compare dock */}
      {!compareDrawerOpen && (
        <div className="fixed bottom-5 left-1/2 z-40 flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-full border border-border/80 bg-background/95 px-3.5 py-2 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <GitCompareArrows className="size-3.5 text-amber-500" />
            <span className="font-mono text-[11px]">{compareRepos.length}/4</span>
          </div>

          <div className="flex max-w-[46vw] items-center gap-1.5 overflow-x-auto">
            {compareRepos.map((repo) => (
              <span
                key={repo.id}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border/60 bg-muted/60 px-2 py-0.5 text-[11px] text-foreground"
              >
                <span className="max-w-[120px] truncate">{repo.name}</span>
                <button
                  type="button"
                  onClick={() => removeCompareRepo(repo.id)}
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                  aria-label={`Remove ${repo.full_name}`}
                >
                  <X className="size-2.5" />
                </button>
              </span>
            ))}
          </div>

          <Button
            size="sm"
            onClick={() => setCompareDrawerOpen(true)}
            disabled={compareRepos.length < 2}
            className="h-7 rounded-full px-3 text-xs font-medium"
          >
            {t('compare.openButton')}
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => {
              setAiResult(null);
              setAiError(null);
              clearCompareRepos();
            }}
            className="size-7 rounded-full text-muted-foreground hover:text-destructive"
            title={t('compare.clearAll')}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      )}

      {/* Side-by-side comparison modal */}
      <Dialog open={compareDrawerOpen} onOpenChange={setCompareDrawerOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[86vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <div>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <GitCompareArrows className="size-4 text-amber-500" />
                  {t('compare.title')}
                </DialogTitle>
                <DialogDescription className="mt-1 text-xs">
                  {t('compare.desc', { count: compareRepos.length })}
                </DialogDescription>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleRunAiCompare}
                  disabled={compareRepos.length < 2 || aiLoading}
                  className="h-8 gap-1.5 rounded-lg border-amber-500/30 bg-amber-500/5 px-3 text-xs text-foreground hover:bg-amber-500/15"
                >
                  {aiLoading ? (
                    <Loader2 className="size-3.5 animate-spin text-amber-500" />
                  ) : (
                    <Sparkles className="size-3.5 text-amber-500" />
                  )}
                  {aiLoading
                    ? t('compare.aiLoading')
                    : isAiConfigured
                      ? t('compare.aiCompare')
                      : t('compare.aiSetup')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setAiResult(null);
                    setAiError(null);
                    clearCompareRepos();
                  }}
                  className="h-8 rounded-lg px-2.5 text-xs text-muted-foreground hover:text-destructive"
                >
                  {t('compare.clearAll')}
                </Button>
              </div>
            </div>
          </DialogHeader>

          {/* AI Comparison Summary Card */}
          {aiError && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              <AlertCircle className="size-3.5 shrink-0" />
              <span>{aiError}</span>
            </div>
          )}

          {aiResult && (
            <div className="space-y-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.04] p-3.5 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <Sparkles className="size-3.5 text-amber-500" />
                {t('compare.aiResultTitle')}
              </div>
              {aiResult.overview && (
                <p className="leading-relaxed text-muted-foreground">{aiResult.overview}</p>
              )}
              {aiResult.recommendations.length > 0 && (
                <ul className="space-y-1.5 pt-0.5">
                  {aiResult.recommendations.map((rec) => (
                    <li
                      key={rec.repo}
                      className="flex flex-wrap items-baseline gap-1.5 text-muted-foreground"
                    >
                      <span className="rounded bg-background/80 px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
                        {rec.repo}
                      </span>
                      <span>{rec.bestFor}</span>
                    </li>
                  ))}
                </ul>
              )}
              {aiResult.winnerHint && (
                <p className="border-t border-amber-500/20 pt-2 text-[11.5px] font-medium text-foreground/90">
                  {aiResult.winnerHint}
                </p>
              )}
            </div>
          )}

          {/* Comparison Table */}
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 bg-muted/40">
                  <th className="w-28 px-3 py-2.5 font-medium text-muted-foreground">
                    {t('compare.metric')}
                  </th>
                  {compareRepos.map((repo) => (
                    <th key={repo.id} className="px-3 py-2.5 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <a
                          href={repo.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-foreground hover:underline underline-offset-4"
                        >
                          <img
                            src={repo.owner.avatar_url}
                            alt={repo.owner.login}
                            className="size-4 rounded-full border border-border/60"
                          />
                          <span className="break-all">{repo.full_name}</span>
                          <ExternalLink className="size-3 shrink-0 opacity-60" />
                        </a>
                        <button
                          type="button"
                          onClick={() => removeCompareRepo(repo.id)}
                          className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                          title={t('compare.remove')}
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {t('compare.description')}
                  </td>
                  {compareRepos.map((repo) => (
                    <td
                      key={repo.id}
                      className="px-3 py-2.5 align-top leading-relaxed text-muted-foreground"
                    >
                      {repo.description || '—'}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {t('compare.language')}
                  </td>
                  {compareRepos.map((repo) => (
                    <td key={repo.id} className="px-3 py-2.5 text-foreground">
                      {repo.language || '—'}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">Stars</td>
                  {compareRepos.map((repo) => {
                    const isTop =
                      compareRepos.length > 1 && repo.stargazers_count === maxStars;
                    return (
                      <td
                        key={repo.id}
                        className={cn(
                          'px-3 py-2.5 font-mono',
                          isTop
                            ? 'font-semibold text-amber-600 dark:text-amber-400'
                            : 'text-foreground',
                        )}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Star className="size-3 text-amber-500/80" />
                          {formatCompactNumber(repo.stargazers_count)}
                        </span>
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">Forks</td>
                  {compareRepos.map((repo) => {
                    const isTop =
                      compareRepos.length > 1 && repo.forks_count === maxForks;
                    return (
                      <td
                        key={repo.id}
                        className={cn(
                          'px-3 py-2.5 font-mono',
                          isTop ? 'font-semibold text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        <span className="inline-flex items-center gap-1">
                          <GitFork className="size-3 opacity-70" />
                          {formatCompactNumber(repo.forks_count)}
                        </span>
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {t('compare.openIssues')}
                  </td>
                  {compareRepos.map((repo) => (
                    <td key={repo.id} className="px-3 py-2.5 font-mono text-muted-foreground">
                      {repo.open_issues_count.toLocaleString()}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {t('compare.license')}
                  </td>
                  {compareRepos.map((repo) => (
                    <td key={repo.id} className="px-3 py-2.5 text-muted-foreground">
                      {repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION'
                        ? repo.license.spdx_id
                        : '—'}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {t('compare.lastPush')}
                  </td>
                  {compareRepos.map((repo) => {
                    const isLatest =
                      compareRepos.length > 1 &&
                      new Date(repo.pushed_at).getTime() === latestPushMs;
                    return (
                      <td
                        key={repo.id}
                        className={cn(
                          'px-3 py-2.5',
                          isLatest
                            ? 'font-medium text-emerald-600 dark:text-emerald-400'
                            : 'text-muted-foreground',
                        )}
                      >
                        {formatRelativeTime(repo.pushed_at, language)}
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">Topics</td>
                  {compareRepos.map((repo) => (
                    <td key={repo.id} className="px-3 py-2.5">
                      {repo.topics && repo.topics.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {repo.topics.slice(0, 6).map((topic) => (
                            <span
                              key={topic}
                              className="rounded border border-border/50 bg-muted/40 px-1.5 py-0.5 font-mono text-[10.5px] text-muted-foreground"
                            >
                              {topic}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
