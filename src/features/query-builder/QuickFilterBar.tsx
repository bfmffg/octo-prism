import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Archive,
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronRight,
  CircleDot,
  Clock,
  Code,
  Code2,
  FolderGit2,
  GitFork,
  GitPullRequest,
  Hash,
  MapPin,
  MessageSquare,
  Plus,
  RotateCcw,
  Scale,
  Star,
  Tag,
  UserCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  appendLabelQualifier,
  appendTopicQualifier,
  buildDateQualifierValue,
  buildRangeValue,
  extractKeywords,
  formatQualifierValue,
  formatRangeDisplay,
  parseRange,
  parseVisualChips,
  removeExactToken,
  removeLabelQualifier,
  removeTopicQualifier,
  replaceQualifier,
  toggleExactToken,
  type FilterChipKind,
  type TimeRangePreset,
  type VisualFilterChip,
} from '@/features/query-builder/query-parser';
import type { SearchDimension } from '@/lib/github-api';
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
  'Vue',
  'C#',
  'PHP',
];

const LICENSES = [
  { value: 'mit', label: 'MIT' },
  { value: 'apache-2.0', label: 'Apache 2.0' },
  { value: 'gpl-3.0', label: 'GPL 3.0' },
  { value: 'bsd-3-clause', label: 'BSD 3-Clause' },
  { value: 'mpl-2.0', label: 'MPL 2.0' },
  { value: 'agpl-3.0', label: 'AGPL 3.0' },
];

const POPULAR_TOPICS = [
  'ai',
  'react',
  'cli',
  'llm',
  'nextjs',
  'rust',
  'docker',
  'typescript',
];

const POPULAR_LABELS = [
  'good first issue',
  'help wanted',
  'bug',
  'enhancement',
  'documentation',
  'bounty',
];

const POPULAR_LOCATIONS = [
  'China',
  'Beijing',
  'Shanghai',
  'San Francisco',
  'New York',
  'Tokyo',
  'London',
  'Remote',
];

const STAR_PRESETS = [
  { label: '> 100', value: '>100' },
  { label: '> 500', value: '>500' },
  { label: '> 1,000', value: '>1000' },
  { label: '> 10,000', value: '>10000' },
];

const COMMENT_PRESETS = [
  { labelKey: 'filters.noComments', value: '0' },
  { label: '> 5', value: '>5' },
  { label: '> 10', value: '>10' },
  { label: '> 50', value: '>50' },
];

const FOLLOWER_PRESETS = [
  { label: '> 100', value: '>100' },
  { label: '> 500', value: '>500' },
  { label: '> 1,000', value: '>1000' },
  { label: '> 5,000', value: '>5000' },
];

const REPO_COUNT_PRESETS = [
  { label: '> 10', value: '>10' },
  { label: '> 20', value: '>20' },
  { label: '> 50', value: '>50' },
  { label: '> 100', value: '>100' },
];

const TIME_PRESETS: { value: Exclude<TimeRangePreset, 'any'>; labelKey: string }[] = [
  { value: '7d', labelKey: 'filters.last7d' },
  { value: '14d', labelKey: 'filters.last14d' },
  { value: '30d', labelKey: 'filters.last30d' },
  { value: '90d', labelKey: 'filters.last90d' },
  { value: '365d', labelKey: 'filters.lastYear' },
];

interface FilterMenuEntry {
  kind: Exclude<FilterChipKind, 'raw'>;
  labelKey: string;
  icon: typeof Star;
  isBoolean?: boolean;
}

const MENU_BY_DIMENSION: Record<SearchDimension, FilterMenuEntry[]> = {
  repositories: [
    { kind: 'language', labelKey: 'filters.language', icon: Code },
    { kind: 'stars', labelKey: 'filters.stars', icon: Star },
    { kind: 'created', labelKey: 'filters.createdAt', icon: Calendar },
    { kind: 'pushed', labelKey: 'filters.updatedAt', icon: Clock },
    { kind: 'license', labelKey: 'filters.license', icon: Scale },
    { kind: 'topic', labelKey: 'filters.topicLabel', icon: Hash },
    {
      kind: 'excludeArchived',
      labelKey: 'filters.excludeArchived',
      icon: Archive,
      isBoolean: true,
    },
    {
      kind: 'excludeForks',
      labelKey: 'filters.excludeForks',
      icon: GitFork,
      isBoolean: true,
    },
  ],
  issues: [
    { kind: 'issueType', labelKey: 'filters.issueType', icon: CircleDot },
    { kind: 'issueState', labelKey: 'filters.state', icon: Check },
    { kind: 'label', labelKey: 'filters.labels', icon: Tag },
    { kind: 'unassigned', labelKey: 'filters.unassigned', icon: UserCheck, isBoolean: true },
    {
      kind: 'noLinkedPr',
      labelKey: 'filters.noLinkedPr',
      icon: GitPullRequest,
      isBoolean: true,
    },
    { kind: 'comments', labelKey: 'filters.comments', icon: MessageSquare },
    { kind: 'created', labelKey: 'filters.createdAt', icon: Calendar },
  ],
  users: [
    { kind: 'userType', labelKey: 'filters.userType', icon: UserRound },
    { kind: 'location', labelKey: 'filters.location', icon: MapPin },
    { kind: 'followers', labelKey: 'filters.followers', icon: Users },
    { kind: 'repos', labelKey: 'filters.repos', icon: FolderGit2 },
    { kind: 'language', labelKey: 'filters.commonLanguage', icon: Code },
  ],
};

function isBooleanKind(kind: FilterChipKind): boolean {
  return (
    kind === 'excludeArchived' ||
    kind === 'excludeForks' ||
    kind === 'unassigned' ||
    kind === 'noLinkedPr'
  );
}

export function QuickFilterBar({
  onOpenSyntax,
}: {
  onOpenSyntax?: () => void;
}) {
  const { t } = useTranslation();
  const dimension = useWorkbenchStore((s) => s.dimension);
  const query = useWorkbenchStore((s) => s.query);
  const sort = useWorkbenchStore((s) => s.sort);
  const setQuery = useWorkbenchStore((s) => s.setQuery);
  const executeQuery = useWorkbenchStore((s) => s.executeQuery);
  const setSort = useWorkbenchStore((s) => s.setSort);

  const [addOpen, setAddOpen] = useState(false);
  const [selectedKind, setSelectedKind] = useState<Exclude<FilterChipKind, 'raw'> | null>(
    null,
  );
  const [editingChipId, setEditingChipId] = useState<string | null>(null);

  const chips = parseVisualChips(query, dimension);
  const activeKinds = new Set(chips.map((c) => c.kind));
  const menuItems = MENU_BY_DIMENSION[dimension];

  const applyQueryChange = (nextQuery: string) => {
    const trimmed = nextQuery.trim();
    if (trimmed) {
      executeQuery(trimmed);
    } else {
      setQuery('');
    }
  };

  const handleRemoveChip = (chip: VisualFilterChip) => {
    let next = query;
    switch (chip.kind) {
      case 'language':
        next = replaceQualifier(query, 'language', null, { matchNegated: false });
        break;
      case 'stars':
        next = replaceQualifier(query, 'stars', null, { matchNegated: false });
        break;
      case 'created':
        next = replaceQualifier(query, 'created', null, { matchNegated: false });
        break;
      case 'pushed':
        next = replaceQualifier(query, 'pushed', null, { matchNegated: false });
        break;
      case 'license':
        next = replaceQualifier(query, 'license', null, { matchNegated: false });
        break;
      case 'topic':
        next = removeTopicQualifier(query, chip.value);
        break;
      case 'excludeArchived':
        next = replaceQualifier(query, 'archived', null, { matchNegated: false });
        break;
      case 'excludeForks':
        next = replaceQualifier(query, 'fork', null, { matchNegated: false });
        break;
      case 'issueType':
        next = toggleExactToken(toggleExactToken(query, 'is:issue', false), 'is:pr', false);
        break;
      case 'issueState':
        next = toggleExactToken(toggleExactToken(query, 'is:open', false), 'is:closed', false);
        next = replaceQualifier(next, 'state', null, { matchNegated: false });
        break;
      case 'label':
        next = removeLabelQualifier(query, chip.value);
        break;
      case 'unassigned':
        next = toggleExactToken(query, 'no:assignee', false);
        break;
      case 'noLinkedPr':
        next = toggleExactToken(query, '-linked:pr', false);
        break;
      case 'comments':
        next = replaceQualifier(query, 'comments', null, { matchNegated: false });
        break;
      case 'userType':
        next = replaceQualifier(query, 'type', null, { matchNegated: false });
        break;
      case 'location':
        next = replaceQualifier(query, 'location', null, { matchNegated: false });
        break;
      case 'followers':
        next = replaceQualifier(query, 'followers', null, { matchNegated: false });
        break;
      case 'repos':
        next = replaceQualifier(query, 'repos', null, { matchNegated: false });
        break;
      case 'raw':
        next = removeExactToken(query, chip.raw);
        break;
    }
    applyQueryChange(next);
  };

  const handleToggleBoolean = (kind: Exclude<FilterChipKind, 'raw'>) => {
    const isActive = activeKinds.has(kind);
    let next = query;
    if (kind === 'excludeArchived') {
      next = replaceQualifier(query, 'archived', isActive ? null : 'false', {
        matchNegated: false,
      });
    } else if (kind === 'excludeForks') {
      next = replaceQualifier(query, 'fork', isActive ? null : 'false', {
        matchNegated: false,
      });
    } else if (kind === 'unassigned') {
      next = toggleExactToken(query, 'no:assignee', !isActive);
    } else if (kind === 'noLinkedPr') {
      next = toggleExactToken(query, '-linked:pr', !isActive);
    }
    applyQueryChange(next);
    setAddOpen(false);
  };

  const handleClearFilters = () => {
    const keywords = extractKeywords(query);
    applyQueryChange(keywords);
  };

  const formatChipContent = (
    chip: VisualFilterChip,
  ): { prefix?: string; text: string } => {
    switch (chip.kind) {
      case 'language':
        return {
          prefix:
            dimension === 'users' ? t('filters.commonLanguage') : t('filters.language'),
          text: chip.value,
        };
      case 'stars':
        return { prefix: t('filters.stars'), text: formatRangeDisplay(chip.value) };
      case 'created': {
        const presetLabel = TIME_PRESETS.find((p) => p.value === chip.timePreset)?.labelKey;
        return {
          prefix: t('filters.createdAt'),
          text: presetLabel ? t(presetLabel) : chip.value,
        };
      }
      case 'pushed': {
        const presetLabel = TIME_PRESETS.find((p) => p.value === chip.timePreset)?.labelKey;
        return {
          prefix: t('filters.updatedAt'),
          text: presetLabel ? t(presetLabel) : chip.value,
        };
      }
      case 'license': {
        const found = LICENSES.find((l) => l.value === chip.value);
        return {
          prefix: t('filters.license'),
          text: found ? found.label : chip.value.toUpperCase(),
        };
      }
      case 'topic':
        return { prefix: t('filters.topic'), text: chip.value };
      case 'excludeArchived':
        return { text: t('filters.excludeArchived') };
      case 'excludeForks':
        return { text: t('filters.excludeForks') };
      case 'issueType':
        return {
          prefix: t('filters.issueType'),
          text: chip.value === 'pr' ? t('filters.onlyPr') : t('filters.onlyIssue'),
        };
      case 'issueState':
        return {
          prefix: t('filters.state'),
          text: chip.value === 'closed' ? t('filters.closed') : t('filters.open'),
        };
      case 'label':
        return { prefix: t('filters.label'), text: chip.value };
      case 'unassigned':
        return { text: t('filters.unassigned') };
      case 'noLinkedPr':
        return { text: t('filters.noLinkedPr') };
      case 'comments':
        return {
          prefix: t('filters.comments'),
          text:
            chip.value === '0'
              ? t('filters.noComments')
              : formatRangeDisplay(chip.value),
        };
      case 'userType':
        return {
          prefix: t('filters.userType'),
          text: chip.value === 'org' ? t('filters.userOrg') : t('filters.userPersonal'),
        };
      case 'location':
        return { prefix: t('filters.location'), text: chip.value };
      case 'followers':
        return { prefix: t('filters.followers'), text: formatRangeDisplay(chip.value) };
      case 'repos':
        return { prefix: t('filters.repos'), text: formatRangeDisplay(chip.value) };
      case 'raw':
        return { text: chip.raw };
    }
  };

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
        : [
            { value: 'best-match', label: t('filters.sortBestMatch') },
            { value: 'followers', label: t('filters.sortFollowers') },
            { value: 'repositories', label: t('filters.sortRepos') },
          ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {/* Active Visual Filter Chips + "+ Add Filter" Trigger */}
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((chip) => {
          const { prefix, text } = formatChipContent(chip);
          const isRaw = chip.kind === 'raw';
          const isBool = isBooleanKind(chip.kind);

          if (isRaw) {
            return (
              <div
                key={chip.id}
                className="inline-flex h-7 items-center rounded-full border border-border/70 bg-muted/40 text-xs transition-colors hover:border-foreground/30"
              >
                <button
                  type="button"
                  onClick={() => onOpenSyntax?.()}
                  title={t('filters.rawFragment')}
                  className="flex h-full items-center gap-1 pl-2.5 pr-1 font-mono text-[11.5px] text-muted-foreground hover:text-foreground"
                >
                  <Code2 className="size-3 opacity-70" />
                  <span>{text}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveChip(chip)}
                  aria-label={`Remove ${text}`}
                  className="mr-1 rounded-full p-0.5 text-muted-foreground/70 transition-colors hover:bg-foreground/10 hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </div>
            );
          }

          if (isBool) {
            return (
              <div
                key={chip.id}
                className="inline-flex h-7 items-center rounded-full border border-foreground/20 bg-foreground/[0.06] text-xs text-foreground transition-colors hover:border-foreground/35"
              >
                <span className="pl-2.5 pr-1 font-medium">{text}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveChip(chip)}
                  aria-label={`Remove ${text}`}
                  className="mr-1 rounded-full p-0.5 text-muted-foreground/80 transition-colors hover:bg-foreground/10 hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </div>
            );
          }

          const editableKind = chip.kind as Exclude<FilterChipKind, 'raw'>;

          return (
            <Popover
              key={chip.id}
              open={editingChipId === chip.id}
              onOpenChange={(open) => setEditingChipId(open ? chip.id : null)}
            >
              <div className="inline-flex h-7 items-center rounded-full border border-foreground/20 bg-foreground/[0.06] text-xs transition-colors hover:border-foreground/35">
                <PopoverTrigger
                  render={
                    <button
                      type="button"
                      className="flex h-full items-center gap-1 pl-2.5 pr-1 text-left outline-none"
                    >
                      {prefix && (
                        <span className="text-muted-foreground">{prefix}:</span>
                      )}
                      <span className="font-medium text-foreground">{text}</span>
                    </button>
                  }
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveChip(chip);
                  }}
                  aria-label={`Remove ${prefix ?? ''} ${text}`}
                  className="mr-1 rounded-full p-0.5 text-muted-foreground/80 transition-colors hover:bg-foreground/10 hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </div>

              <PopoverContent align="start" className="w-68 p-3">
                <FilterEditorBody
                  kind={editableKind}
                  dimension={dimension}
                  query={query}
                  editingValue={chip.value}
                  onApply={(nextQuery) => {
                    applyQueryChange(nextQuery);
                    setEditingChipId(null);
                  }}
                />
              </PopoverContent>
            </Popover>
          );
        })}

        {/* "+ Add Filter" Popover */}
        <Popover
          open={addOpen}
          onOpenChange={(open) => {
            setAddOpen(open);
            if (!open) setSelectedKind(null);
          }}
        >
          <PopoverTrigger
            render={
              <button
                type="button"
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-border/80 bg-transparent px-2.5 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:bg-muted/40 hover:text-foreground',
                  addOpen && 'border-foreground/40 bg-muted/50 text-foreground',
                )}
              >
                <Plus className="size-3" />
                <span>{t('filters.addFilter')}</span>
              </button>
            }
          />
          <PopoverContent align="start" className="w-68 p-2">
            {selectedKind === null ? (
              <div className="space-y-1">
                <div className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                  {t('filters.addFilterTitle')}
                </div>
                <div className="space-y-0.5">
                  {menuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeKinds.has(item.kind);
                    return (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => {
                          if (item.isBoolean) {
                            handleToggleBoolean(item.kind);
                          } else {
                            setSelectedKind(item.kind);
                          }
                        }}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
                      >
                        <span className="flex items-center gap-2">
                          <Icon className="size-3.5 text-muted-foreground" />
                          <span>{t(item.labelKey)}</span>
                        </span>
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          {isActive &&
                            (item.isBoolean ? (
                              <Check className="size-3.5 text-emerald-500" />
                            ) : (
                              <span className="size-1.5 rounded-full bg-foreground/60" />
                            ))}
                          {!item.isBoolean && <ChevronRight className="size-3 opacity-60" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 p-1">
                <button
                  type="button"
                  onClick={() => setSelectedKind(null)}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ArrowLeft className="size-3" />
                  <span>
                    {t(
                      menuItems.find((m) => m.kind === selectedKind)?.labelKey ??
                        'filters.back',
                    )}
                  </span>
                </button>

                <FilterEditorBody
                  kind={selectedKind}
                  dimension={dimension}
                  query={query}
                  onApply={(nextQuery) => {
                    applyQueryChange(nextQuery);
                    setAddOpen(false);
                    setSelectedKind(null);
                  }}
                />
              </div>
            )}
          </PopoverContent>
        </Popover>

        {/* Subtle Clear All Filters action */}
        {chips.length > 0 && (
          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11.5px] text-muted-foreground/80 transition-colors hover:bg-muted/60 hover:text-foreground"
          >
            <RotateCcw className="size-3" />
            <span>{t('filters.clearAll')}</span>
          </button>
        )}
      </div>

      {/* Right Control: Sort Selector */}
      <div className="flex shrink-0 items-center gap-1.5">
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
      </div>
    </div>
  );
}

/**
 * Shared filter value editor used both inside "+ Add filter" and when clicking an existing chip.
 */
function FilterEditorBody({
  kind,
  dimension,
  query,
  editingValue,
  onApply,
}: {
  kind: Exclude<FilterChipKind, 'raw'>;
  dimension: SearchDimension;
  query: string;
  editingValue?: string;
  onApply: (nextQuery: string) => void;
}) {
  const { t } = useTranslation();

  // Local state for custom inputs / ranges
  const initialRange = parseRange(editingValue);
  const [minVal, setMinVal] = useState(initialRange.min);
  const [maxVal, setMaxVal] = useState(initialRange.max);
  const [customText, setCustomText] = useState(
    kind === 'language' || kind === 'location' ? (editingValue ?? '') : '',
  );

  // 1. Language
  if (kind === 'language') {
    const applyLang = (lang: string) => {
      const cleaned = lang.trim();
      if (!cleaned) return;
      onApply(
        replaceQualifier(query, 'language', formatQualifierValue(cleaned), {
          matchNegated: false,
        }),
      );
    };

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_LANGUAGES.map((lang) => {
            const active = editingValue?.toLowerCase() === lang.toLowerCase();
            return (
              <QuickOptionPill key={lang} active={active} onClick={() => applyLang(lang)}>
                {lang}
              </QuickOptionPill>
            );
          })}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyLang(customText);
          }}
          className="flex items-center gap-1.5 border-t border-border/50 pt-2"
        >
          <Input
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder={t('filters.customInput')}
            className="h-7 text-xs"
          />
          <Button type="submit" size="xs" disabled={!customText.trim()}>
            {t('filters.apply')}
          </Button>
        </form>
      </div>
    );
  }

  // 2. Numeric Ranges: Stars, Comments, Followers, Repos
  if (
    kind === 'stars' ||
    kind === 'comments' ||
    kind === 'followers' ||
    kind === 'repos'
  ) {
    const qualifierKey = kind;
    const presets =
      kind === 'stars'
        ? STAR_PRESETS
        : kind === 'comments'
          ? COMMENT_PRESETS
          : kind === 'followers'
            ? FOLLOWER_PRESETS
            : REPO_COUNT_PRESETS;

    const applyRangeRaw = (val: string) => {
      onApply(replaceQualifier(query, qualifierKey, val, { matchNegated: false }));
    };

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => {
            const label = 'labelKey' in p && p.labelKey ? t(p.labelKey) : p.label;
            const active = editingValue === p.value;
            return (
              <QuickOptionPill
                key={p.value}
                active={active}
                onClick={() => applyRangeRaw(p.value)}
              >
                {label}
              </QuickOptionPill>
            );
          })}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const built = buildRangeValue(minVal, maxVal);
            if (built) applyRangeRaw(built);
          }}
          className="space-y-1.5 border-t border-border/50 pt-2"
        >
          <div className="text-[11px] text-muted-foreground">
            {t('filters.customRange')}
          </div>
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              min={0}
              value={minVal}
              onChange={(e) => setMinVal(e.target.value)}
              placeholder={
                kind === 'comments' ? t('filters.minComments') : t('filters.minStars')
              }
              className="h-7 font-mono text-xs"
            />
            <span className="text-xs text-muted-foreground">–</span>
            <Input
              type="number"
              min={0}
              value={maxVal}
              onChange={(e) => setMaxVal(e.target.value)}
              placeholder={
                kind === 'comments' ? t('filters.maxComments') : t('filters.maxStars')
              }
              className="h-7 font-mono text-xs"
            />
            <Button
              type="submit"
              size="xs"
              disabled={!minVal.trim() && !maxVal.trim()}
            >
              {t('filters.apply')}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  // 3. Time Presets: Created / Pushed
  if (kind === 'created' || kind === 'pushed') {
    return (
      <div className="flex flex-col gap-0.5">
        {TIME_PRESETS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => {
              const dateVal = buildDateQualifierValue(opt.value);
              onApply(replaceQualifier(query, kind, dateVal, { matchNegated: false }));
            }}
            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
          >
            <span>{t(opt.labelKey)}</span>
          </button>
        ))}
      </div>
    );
  }

  // 4. License
  if (kind === 'license') {
    return (
      <div className="flex flex-wrap gap-1.5">
        {LICENSES.map((lic) => {
          const active = editingValue?.toLowerCase() === lic.value;
          return (
            <QuickOptionPill
              key={lic.value}
              active={active}
              onClick={() =>
                onApply(
                  replaceQualifier(query, 'license', lic.value, { matchNegated: false }),
                )
              }
            >
              {lic.label}
            </QuickOptionPill>
          );
        })}
      </div>
    );
  }

  // 5. Topic
  if (kind === 'topic') {
    const applyTopic = (topic: string) => {
      const cleaned = topic.trim();
      if (!cleaned) return;
      const base = editingValue ? removeTopicQualifier(query, editingValue) : query;
      onApply(appendTopicQualifier(base, cleaned));
    };

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_TOPICS.map((topic) => {
            const active = editingValue?.toLowerCase() === topic;
            return (
              <QuickOptionPill
                key={topic}
                active={active}
                onClick={() => applyTopic(topic)}
              >
                #{topic}
              </QuickOptionPill>
            );
          })}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyTopic(customText);
          }}
          className="flex items-center gap-1.5 border-t border-border/50 pt-2"
        >
          <Input
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder={t('filters.topicPlaceholder')}
            className="h-7 text-xs"
          />
          <Button type="submit" size="xs" disabled={!customText.trim()}>
            {t('filters.apply')}
          </Button>
        </form>
      </div>
    );
  }

  // 6. Issue Type
  if (kind === 'issueType') {
    const applyType = (val: 'issue' | 'pr') => {
      let next = toggleExactToken(query, 'is:issue', false);
      next = toggleExactToken(next, 'is:pr', false);
      next = toggleExactToken(next, `is:${val}`, true);
      onApply(next);
    };

    return (
      <div className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => applyType('issue')}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
        >
          <span>{t('filters.onlyIssue')}</span>
          {editingValue === 'issue' && <Check className="size-3.5 text-emerald-500" />}
        </button>
        <button
          type="button"
          onClick={() => applyType('pr')}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
        >
          <span>{t('filters.onlyPr')}</span>
          {editingValue === 'pr' && <Check className="size-3.5 text-emerald-500" />}
        </button>
      </div>
    );
  }

  // 7. Issue State
  if (kind === 'issueState') {
    const applyState = (val: 'open' | 'closed') => {
      let next = toggleExactToken(query, 'is:open', false);
      next = toggleExactToken(next, 'is:closed', false);
      next = replaceQualifier(next, 'state', null, { matchNegated: false });
      next = toggleExactToken(next, `is:${val}`, true);
      onApply(next);
    };

    return (
      <div className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => applyState('open')}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
        >
          <span>{t('filters.open')}</span>
          {editingValue === 'open' && <Check className="size-3.5 text-emerald-500" />}
        </button>
        <button
          type="button"
          onClick={() => applyState('closed')}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
        >
          <span>{t('filters.closed')}</span>
          {editingValue === 'closed' && <Check className="size-3.5 text-emerald-500" />}
        </button>
      </div>
    );
  }

  // 8. Labels (Issues)
  if (kind === 'label') {
    const applyLabel = (label: string) => {
      const cleaned = label.trim();
      if (!cleaned) return;
      const base = editingValue ? removeLabelQualifier(query, editingValue) : query;
      onApply(appendLabelQualifier(base, cleaned));
    };

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_LABELS.map((label) => {
            const active = editingValue?.toLowerCase() === label.toLowerCase();
            return (
              <QuickOptionPill
                key={label}
                active={active}
                onClick={() => applyLabel(label)}
              >
                {label}
              </QuickOptionPill>
            );
          })}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyLabel(customText);
          }}
          className="flex items-center gap-1.5 border-t border-border/50 pt-2"
        >
          <Input
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder={t('filters.labelsPlaceholder')}
            className="h-7 text-xs"
          />
          <Button type="submit" size="xs" disabled={!customText.trim()}>
            {t('filters.apply')}
          </Button>
        </form>
      </div>
    );
  }

  // 9. User Type (Personal / Org)
  if (kind === 'userType') {
    const applyUserType = (val: 'user' | 'org') => {
      onApply(replaceQualifier(query, 'type', val, { matchNegated: false }));
    };

    return (
      <div className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => applyUserType('user')}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
        >
          <span>{t('filters.userPersonal')}</span>
          {editingValue === 'user' && <Check className="size-3.5 text-emerald-500" />}
        </button>
        <button
          type="button"
          onClick={() => applyUserType('org')}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
        >
          <span>{t('filters.userOrg')}</span>
          {editingValue === 'org' && <Check className="size-3.5 text-emerald-500" />}
        </button>
      </div>
    );
  }

  // 10. Location (Users)
  if (kind === 'location') {
    const applyLocation = (loc: string) => {
      const cleaned = loc.trim();
      if (!cleaned) return;
      onApply(
        replaceQualifier(query, 'location', formatQualifierValue(cleaned), {
          matchNegated: false,
        }),
      );
    };

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_LOCATIONS.map((loc) => {
            const active = editingValue?.toLowerCase() === loc.toLowerCase();
            return (
              <QuickOptionPill
                key={loc}
                active={active}
                onClick={() => applyLocation(loc)}
              >
                {loc}
              </QuickOptionPill>
            );
          })}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyLocation(customText);
          }}
          className="flex items-center gap-1.5 border-t border-border/50 pt-2"
        >
          <Input
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder={t('filters.locationPlaceholder')}
            className="h-7 text-xs"
          />
          <Button type="submit" size="xs" disabled={!customText.trim()}>
            {t('filters.apply')}
          </Button>
        </form>
      </div>
    );
  }

  void dimension;
  return null;
}

function QuickOptionPill({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-6 items-center rounded-md border px-2 text-xs transition-colors',
        active
          ? 'border-foreground/40 bg-foreground/10 font-medium text-foreground'
          : 'border-border/70 bg-background/70 text-muted-foreground hover:border-foreground/30 hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}
