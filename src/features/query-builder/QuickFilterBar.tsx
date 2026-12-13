import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  buildDateQualifierValue,
  buildRangeValue,
  extractIssueFilters,
  extractRepoFilters,
  extractUserFilters,
  formatLabelsQualifierValue,
  formatQualifierValue,
  replaceQualifier,
  toggleExactToken,
  type TimeRangePreset,
} from '@/features/query-builder/query-parser';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

const POPULAR_LANGUAGES = [
  'TypeScript',
  'Python',
  'Rust',
  'Go',
  'JavaScript',
  'Java',
  'C++',
  'Swift',
  'Kotlin',
];

const LICENSES = [
  { value: 'mit', label: 'MIT' },
  { value: 'apache-2.0', label: 'Apache 2.0' },
  { value: 'gpl-3.0', label: 'GPL 3.0' },
  { value: 'bsd-3-clause', label: 'BSD 3-Clause' },
  { value: 'mpl-2.0', label: 'MPL 2.0' },
];

export function QuickFilterBar() {
  const { t } = useTranslation();
  const dimension = useWorkbenchStore((s) => s.dimension);
  const query = useWorkbenchStore((s) => s.query);
  const sort = useWorkbenchStore((s) => s.sort);
  const executeQuery = useWorkbenchStore((s) => s.executeQuery);
  const setSort = useWorkbenchStore((s) => s.setSort);

  const [drawerOpen, setDrawerOpen] = useState(false);

  const applyQueryChange = (nextQuery: string) => {
    executeQuery(nextQuery);
  };

  // Repositories state (only count filters strictly inside the collapsible panel)
  const repoFilters = extractRepoFilters(query);
  const repoAdvancedCount =
    (repoFilters.minStars || repoFilters.maxStars ? 1 : 0) +
    (repoFilters.license ? 1 : 0) +
    (repoFilters.topic ? 1 : 0);

  // Issues state
  const issueFilters = extractIssueFilters(query);
  const issueAdvancedCount =
    (issueFilters.issueType !== 'all' ? 1 : 0) +
    (issueFilters.labels ? 1 : 0) +
    (issueFilters.minComments || issueFilters.maxComments ? 1 : 0);

  // Users state
  const userFilters = extractUserFilters(query);
  const userAdvancedCount =
    (userFilters.minFollowers ? 1 : 0) +
    (userFilters.minRepos ? 1 : 0) +
    (userFilters.location ? 1 : 0);

  const activeAdvancedCount =
    dimension === 'repositories'
      ? repoAdvancedCount
      : dimension === 'issues'
        ? issueAdvancedCount
        : dimension === 'users'
          ? userAdvancedCount
          : 0;

  const sortOptions =
    dimension === 'repositories'
      ? [
          { value: 'best-match', label: t('filters.sortBestMatch') },
          { value: 'stars', label: t('filters.sortStars') },
          { value: 'updated', label: t('filters.sortUpdated') },
        ]
      : dimension === 'issues'
        ? [
            { value: 'best-match', label: t('filters.sortBestMatch') },
            { value: 'created', label: t('filters.sortCreated') },
            { value: 'updated', label: t('filters.sortUpdated') },
            { value: 'comments', label: t('filters.sortComments') },
          ]
        : dimension === 'users'
          ? [
              { value: 'best-match', label: t('filters.sortBestMatch') },
              { value: 'followers', label: t('filters.sortFollowers') },
              { value: 'repositories', label: t('filters.sortRepos') },
            ]
          : [{ value: 'best-match', label: t('filters.sortBestMatch') }];

  const timeOptions: { value: TimeRangePreset; label: string }[] = [
    { value: 'any', label: t('filters.anyTime') },
    { value: '7d', label: t('filters.last7d') },
    { value: '14d', label: t('filters.last14d') },
    { value: '30d', label: t('filters.last30d') },
    { value: '90d', label: t('filters.last90d') },
    { value: '365d', label: t('filters.lastYear') },
  ];

  const handleReset = () => {
    if (dimension === 'repositories') {
      applyQueryChange('stars:>100 archived:false');
    } else if (dimension === 'issues') {
      applyQueryChange('is:issue is:open');
    } else if (dimension === 'users') {
      applyQueryChange('type:user followers:>100');
    } else {
      applyQueryChange('');
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Single compact row of high-frequency quick filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* REPOSITORIES quick pills */}
          {dimension === 'repositories' && (
            <>
              <Select
                value={repoFilters.language || '__any__'}
                onValueChange={(val) => {
                  const next = replaceQualifier(
                    query,
                    'language',
                    !val || val === '__any__' ? null : formatQualifierValue(val),
                    { matchNegated: false },
                  );
                  applyQueryChange(next);
                }}
              >
                <SelectTrigger
                  size="sm"
                  className="h-7 rounded-full border-border/60 bg-background/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <SelectValue placeholder={t('filters.language')}>
                    {repoFilters.language || t('filters.anyLanguage')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__any__">{t('filters.anyLanguage')}</SelectItem>
                  {POPULAR_LANGUAGES.map((lang) => (
                    <SelectItem key={lang} value={lang}>
                      {lang}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={repoFilters.timeRange}
                onValueChange={(val) => {
                  const range = (val ?? 'any') as TimeRangePreset;
                  const dateVal = buildDateQualifierValue(range);
                  const next = replaceQualifier(query, repoFilters.timeField, dateVal, {
                    matchNegated: false,
                  });
                  applyQueryChange(next);
                }}
              >
                <SelectTrigger
                  size="sm"
                  className="h-7 rounded-full border-border/60 bg-background/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <SelectValue placeholder={t('filters.timeRange')}>
                    {timeOptions.find((o) => o.value === repoFilters.timeRange)?.label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {timeOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <FilterPill
                active={repoFilters.excludeArchived}
                onClick={() => {
                  const next = replaceQualifier(
                    query,
                    'archived',
                    repoFilters.excludeArchived ? null : 'false',
                    { matchNegated: false },
                  );
                  applyQueryChange(next);
                }}
              >
                {t('filters.excludeArchived')}
              </FilterPill>
            </>
          )}

          {/* ISSUES & PRs quick pills */}
          {dimension === 'issues' && (
            <>
              <FilterPill
                active={issueFilters.state === 'open'}
                onClick={() => {
                  let next = toggleExactToken(query, 'is:closed', false);
                  next = toggleExactToken(next, 'is:open', issueFilters.state !== 'open');
                  applyQueryChange(next);
                }}
              >
                {t('filters.open')}
              </FilterPill>

              <FilterPill
                active={issueFilters.unassigned}
                onClick={() => {
                  const next = toggleExactToken(
                    query,
                    'no:assignee',
                    !issueFilters.unassigned,
                  );
                  applyQueryChange(next);
                }}
              >
                {t('filters.unassigned')}
              </FilterPill>

              <FilterPill
                active={issueFilters.noLinkedPr}
                onClick={() => {
                  const next = toggleExactToken(
                    query,
                    '-linked:pr',
                    !issueFilters.noLinkedPr,
                  );
                  applyQueryChange(next);
                }}
              >
                {t('filters.noLinkedPr')}
              </FilterPill>

              <Select
                value={issueFilters.timeRange}
                onValueChange={(val) => {
                  const range = (val ?? 'any') as TimeRangePreset;
                  const next = replaceQualifier(
                    query,
                    'created',
                    buildDateQualifierValue(range),
                    { matchNegated: false },
                  );
                  applyQueryChange(next);
                }}
              >
                <SelectTrigger
                  size="sm"
                  className="h-7 rounded-full border-border/60 bg-background/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <SelectValue placeholder={t('filters.timeRange')}>
                    {timeOptions.find((o) => o.value === issueFilters.timeRange)?.label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {timeOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}

          {/* USERS quick pills */}
          {dimension === 'users' && (
            <Select
              value={userFilters.language || '__any__'}
              onValueChange={(val) => {
                const next = replaceQualifier(
                  query,
                  'language',
                  !val || val === '__any__' ? null : formatQualifierValue(val),
                  { matchNegated: false },
                );
                applyQueryChange(next);
              }}
            >
              <SelectTrigger
                size="sm"
                className="h-7 rounded-full border-border/60 bg-background/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <SelectValue placeholder={t('filters.language')}>
                  {userFilters.language || t('filters.anyLanguage')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__any__">{t('filters.anyLanguage')}</SelectItem>
                {POPULAR_LANGUAGES.map((lang) => (
                  <SelectItem key={lang} value={lang}>
                    {lang}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* CODE quick pill */}
          {dimension === 'code' && (
            <Select
              value={extractRepoFilters(query).language || '__any__'}
              onValueChange={(val) => {
                const next = replaceQualifier(
                  query,
                  'language',
                  !val || val === '__any__' ? null : formatQualifierValue(val),
                  { matchNegated: false },
                );
                applyQueryChange(next);
              }}
            >
              <SelectTrigger
                size="sm"
                className="h-7 rounded-full border-border/60 bg-background/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <SelectValue placeholder={t('filters.language')}>
                  {extractRepoFilters(query).language || t('filters.anyLanguage')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__any__">{t('filters.anyLanguage')}</SelectItem>
                {POPULAR_LANGUAGES.map((lang) => (
                  <SelectItem key={lang} value={lang}>
                    {lang}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Right controls: Sort + More Filters drawer toggle */}
        <div className="flex items-center gap-1.5">
          {sortOptions.length > 1 && (
            <Select
              value={sort}
              onValueChange={(val) => {
                if (val) setSort(val, 'desc');
              }}
            >
              <SelectTrigger
                size="sm"
                className="h-7 rounded-full border-border/60 bg-background/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowUpDown className="mr-1 size-3 opacity-70" />
                <SelectValue>
                  {sortOptions.find((o) => o.value === sort)?.label ??
                    t('filters.sortBestMatch')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                {sortOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {dimension !== 'code' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDrawerOpen((v) => !v)}
              className={cn(
                'h-7 gap-1.5 rounded-full border-border/60 px-2.5 text-xs font-normal text-muted-foreground hover:text-foreground',
                drawerOpen && 'border-foreground/30 bg-muted/60 text-foreground',
              )}
            >
              <SlidersHorizontal className="size-3" />
              <span>{t('filters.moreFilters')}</span>
              {activeAdvancedCount > 0 && (
                <span className="flex size-4 items-center justify-center rounded-full bg-foreground text-[10px] font-medium text-background">
                  {activeAdvancedCount}
                </span>
              )}
              {drawerOpen ? (
                <ChevronUp className="size-3 opacity-70" />
              ) : (
                <ChevronDown className="size-3 opacity-70" />
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Collapsible Advanced Filters Panel (Progressive Disclosure) */}
      {drawerOpen && dimension !== 'code' && (
        <div className="rounded-xl border border-border/60 bg-card/50 p-4">
          {dimension === 'repositories' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Stars range */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('filters.stars')}
                </label>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    min={0}
                    placeholder={t('filters.minStars')}
                    value={repoFilters.minStars}
                    onChange={(e) => {
                      const range = buildRangeValue(e.target.value, repoFilters.maxStars);
                      applyQueryChange(
                        replaceQualifier(query, 'stars', range, { matchNegated: false }),
                      );
                    }}
                    className="h-8 text-xs font-mono"
                  />
                  <span className="text-xs text-muted-foreground">..</span>
                  <Input
                    type="number"
                    min={0}
                    placeholder={t('filters.maxStars')}
                    value={repoFilters.maxStars}
                    onChange={(e) => {
                      const range = buildRangeValue(repoFilters.minStars, e.target.value);
                      applyQueryChange(
                        replaceQualifier(query, 'stars', range, { matchNegated: false }),
                      );
                    }}
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>

              {/* License */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('filters.license')}
                </label>
                <Select
                  value={repoFilters.license || '__any__'}
                  onValueChange={(val) => {
                    applyQueryChange(
                      replaceQualifier(
                        query,
                        'license',
                        !val || val === '__any__' ? null : val,
                        { matchNegated: false },
                      ),
                    );
                  }}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue>
                      {LICENSES.find((l) => l.value === repoFilters.license)?.label ??
                        t('filters.anyLicense')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__any__">{t('filters.anyLicense')}</SelectItem>
                    {LICENSES.map((lic) => (
                      <SelectItem key={lic.value} value={lic.value}>
                        {lic.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Topic */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('filters.topic')}
                </label>
                <Input
                  placeholder={t('filters.topicPlaceholder')}
                  value={repoFilters.topic}
                  onChange={(e) => {
                    const firstTopic = e.target.value.split(',')[0]?.trim() ?? '';
                    applyQueryChange(
                      replaceQualifier(
                        query,
                        'topic',
                        firstTopic ? formatQualifierValue(firstTopic) : null,
                        { matchNegated: false },
                      ),
                    );
                  }}
                  className="h-8 text-xs"
                />
              </div>

              {/* Exclude archived + Reset */}
              <div className="flex flex-col justify-between gap-2">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('filters.excludeArchived')}
                </label>
                <div className="flex h-8 items-center justify-between">
                  <Switch
                    checked={repoFilters.excludeArchived}
                    onCheckedChange={(checked) => {
                      applyQueryChange(
                        replaceQualifier(query, 'archived', checked ? 'false' : null, {
                          matchNegated: false,
                        }),
                      );
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={handleReset}
                    className="gap-1 text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="size-3" />
                    {t('filters.resetFilters')}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {dimension === 'issues' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Type: all / issue / pr */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('filters.issueType')}
                </label>
                <Select
                  value={issueFilters.issueType}
                  onValueChange={(val) => {
                    let next = toggleExactToken(query, 'is:issue', false);
                    next = toggleExactToken(next, 'is:pr', false);
                    if (val === 'issue') next = toggleExactToken(next, 'is:issue', true);
                    if (val === 'pr') next = toggleExactToken(next, 'is:pr', true);
                    applyQueryChange(next);
                  }}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue>
                      {issueFilters.issueType === 'issue'
                        ? t('filters.onlyIssue')
                        : issueFilters.issueType === 'pr'
                          ? t('filters.onlyPr')
                          : t('filters.allTypes')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('filters.allTypes')}</SelectItem>
                    <SelectItem value="issue">{t('filters.onlyIssue')}</SelectItem>
                    <SelectItem value="pr">{t('filters.onlyPr')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Labels (comma OR syntax) */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('filters.labels')}
                </label>
                <Input
                  placeholder={t('filters.labelsPlaceholder')}
                  value={issueFilters.labels}
                  onChange={(e) => {
                    const formatted = formatLabelsQualifierValue(e.target.value);
                    applyQueryChange(
                      replaceQualifier(query, 'label', formatted || null, {
                        matchNegated: false,
                      }),
                    );
                  }}
                  className="h-8 text-xs font-mono"
                />
              </div>

              {/* Comments range */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-muted-foreground">
                    {t('filters.comments')}
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={handleReset}
                    className="h-5 gap-1 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="size-2.5" />
                    {t('filters.resetFilters')}
                  </Button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    min={0}
                    placeholder={t('filters.minComments')}
                    value={issueFilters.minComments}
                    onChange={(e) => {
                      const range = buildRangeValue(
                        e.target.value,
                        issueFilters.maxComments,
                      );
                      applyQueryChange(
                        replaceQualifier(query, 'comments', range, {
                          matchNegated: false,
                        }),
                      );
                    }}
                    className="h-8 text-xs font-mono"
                  />
                  <span className="text-xs text-muted-foreground">..</span>
                  <Input
                    type="number"
                    min={0}
                    placeholder={t('filters.maxComments')}
                    value={issueFilters.maxComments}
                    onChange={(e) => {
                      const range = buildRangeValue(
                        issueFilters.minComments,
                        e.target.value,
                      );
                      applyQueryChange(
                        replaceQualifier(query, 'comments', range, {
                          matchNegated: false,
                        }),
                      );
                    }}
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {dimension === 'users' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('filters.followers')}
                </label>
                <Input
                  type="number"
                  min={0}
                  placeholder="500"
                  value={userFilters.minFollowers}
                  onChange={(e) => {
                    const range = buildRangeValue(e.target.value, '');
                    applyQueryChange(
                      replaceQualifier(query, 'followers', range, {
                        matchNegated: false,
                      }),
                    );
                  }}
                  className="h-8 text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('filters.repos')}
                </label>
                <Input
                  type="number"
                  min={0}
                  placeholder="20"
                  value={userFilters.minRepos}
                  onChange={(e) => {
                    const range = buildRangeValue(e.target.value, '');
                    applyQueryChange(
                      replaceQualifier(query, 'repos', range, { matchNegated: false }),
                    );
                  }}
                  className="h-8 text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-muted-foreground">
                    {t('filters.location')}
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={handleReset}
                    className="h-5 gap-1 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="size-2.5" />
                    {t('filters.resetFilters')}
                  </Button>
                </div>
                <Input
                  placeholder={t('filters.locationPlaceholder')}
                  value={userFilters.location}
                  onChange={(e) => {
                    applyQueryChange(
                      replaceQualifier(
                        query,
                        'location',
                        e.target.value.trim()
                          ? formatQualifierValue(e.target.value)
                          : null,
                        { matchNegated: false },
                      ),
                    );
                  }}
                  className="h-8 text-xs"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-7 items-center rounded-full border px-2.5 text-xs transition-colors',
        active
          ? 'border-foreground/30 bg-foreground/10 font-medium text-foreground'
          : 'border-border/60 bg-background/70 text-muted-foreground hover:border-border hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}
