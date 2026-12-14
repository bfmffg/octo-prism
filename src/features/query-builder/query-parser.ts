import { getRelativeDateISO } from '@/lib/date';
import type { SearchDimension } from '@/lib/github-api';

export interface QualifierToken {
  type: 'qualifier';
  raw: string;
  negated: boolean;
  key: string;
  value: string;
}

export interface KeywordToken {
  type: 'keyword';
  raw: string;
}

export interface WhitespaceToken {
  type: 'whitespace';
  raw: string;
}

export type QueryToken = QualifierToken | KeywordToken | WhitespaceToken;

/**
 * Tokenizes a GitHub search query while preserving quoted values such as
 * label:"good first issue" or label:"good first issue",bounty.
 */
export function tokenizeQuery(input: string): QueryToken[] {
  const tokens: QueryToken[] = [];
  let i = 0;

  while (i < input.length) {
    if (/\s/.test(input[i])) {
      let end = i + 1;
      while (end < input.length && /\s/.test(input[end])) end++;
      tokens.push({ type: 'whitespace', raw: input.slice(i, end) });
      i = end;
      continue;
    }

    let end = i;
    let inQuotes = false;
    while (end < input.length) {
      const ch = input[end];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (!inQuotes && /\s/.test(ch)) {
        break;
      }
      end++;
    }

    const raw = input.slice(i, end);
    const match = /^(-?)([a-zA-Z_-]+):(.*)$/.exec(raw);
    if (match && match[3].length > 0) {
      tokens.push({
        type: 'qualifier',
        raw,
        negated: match[1] === '-',
        key: match[2].toLowerCase(),
        value: match[3],
      });
    } else {
      tokens.push({ type: 'keyword', raw });
    }
    i = end;
  }

  return tokens;
}

function normalizeSpacing(parts: string[]): string {
  return parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

export function stripQuotes(value: string): string {
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
    return value.slice(1, -1);
  }
  return value;
}

export function formatQualifierValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.includes(' ') && !(trimmed.startsWith('"') && trimmed.endsWith('"'))) {
    return `"${trimmed}"`;
  }
  return trimmed;
}

/**
 * Formats multi-label OR syntax for GitHub:
 * e.g. "good first issue, bounty" -> label:"good first issue",bounty
 */
export function formatLabelsQualifierValue(input: string): string {
  const parts = input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => (part.includes(' ') ? `"${part.replace(/^"|"$/g, '')}"` : part));

  return parts.join(',');
}

export function parseRange(raw?: string): { min: string; max: string } {
  if (!raw) return { min: '', max: '' };
  const cleaned = raw.trim();
  const between = /^(\d+)\.\.(\d+)$/.exec(cleaned);
  if (between) {
    return { min: between[1], max: between[2] };
  }
  const gt = /^>=?(\d+)$/.exec(cleaned);
  if (gt) {
    return { min: gt[1], max: '' };
  }
  const lt = /^<=?(\d+)$/.exec(cleaned);
  if (lt) {
    return { min: '', max: lt[1] };
  }
  if (/^\d+$/.test(cleaned)) {
    return { min: cleaned, max: cleaned };
  }
  return { min: '', max: '' };
}

export function buildRangeValue(min: string, max: string): string | null {
  const cleanMin = min.trim().replace(/[^\d]/g, '');
  const cleanMax = max.trim().replace(/[^\d]/g, '');
  if (cleanMin && cleanMax) return `${cleanMin}..${cleanMax}`;
  if (cleanMin) return `>${cleanMin}`;
  if (cleanMax) return `<=${cleanMax}`;
  return null;
}

export type TimeRangePreset = 'any' | '7d' | '14d' | '30d' | '90d' | '365d';

const TIME_RANGE_DAYS: Record<Exclude<TimeRangePreset, 'any'>, number> = {
  '7d': 7,
  '14d': 14,
  '30d': 30,
  '90d': 90,
  '365d': 365,
};

export function inferTimeRangeFromQualifier(value?: string): TimeRangePreset {
  if (!value) return 'any';
  const match = /^>=?(\d{4}-\d{2}-\d{2})$/.exec(value.trim());
  if (!match) return 'any';
  const target = new Date(`${match[1]}T00:00:00Z`).getTime();
  if (Number.isNaN(target)) return 'any';
  const diffDays = Math.round((Date.now() - target) / 86_400_000);

  if (diffDays <= 8) return '7d';
  if (diffDays <= 16) return '14d';
  if (diffDays <= 35) return '30d';
  if (diffDays <= 100) return '90d';
  if (diffDays <= 380) return '365d';
  return 'any';
}

export function buildDateQualifierValue(range: TimeRangePreset): string | null {
  if (range === 'any') return null;
  return `>${getRelativeDateISO(TIME_RANGE_DAYS[range])}`;
}

export function replaceQualifier(
  query: string,
  key: string,
  nextValue: string | null,
  options?: { negated?: boolean; matchNegated?: boolean },
): string {
  const normalizedKey = key.toLowerCase();
  const negated = options?.negated ?? false;
  const matchNegated = options?.matchNegated;

  const tokens = tokenizeQuery(query);
  const kept: string[] = [];
  let replaced = false;

  for (const token of tokens) {
    if (token.type === 'whitespace') continue;
    if (
      token.type === 'qualifier' &&
      token.key === normalizedKey &&
      (matchNegated === undefined || token.negated === matchNegated)
    ) {
      if (!replaced && nextValue) {
        kept.push(`${negated ? '-' : ''}${normalizedKey}:${nextValue}`);
        replaced = true;
      }
      continue;
    }
    kept.push(token.raw);
  }

  if (!replaced && nextValue) {
    kept.push(`${negated ? '-' : ''}${normalizedKey}:${nextValue}`);
  }

  return normalizeSpacing(kept);
}

export function toggleExactToken(query: string, rawToken: string, enabled: boolean): string {
  const tokens = tokenizeQuery(query);
  const targetLower = rawToken.toLowerCase();
  const kept: string[] = [];
  let found = false;

  for (const token of tokens) {
    if (token.type === 'whitespace') continue;
    if (token.raw.toLowerCase() === targetLower) {
      if (enabled && !found) {
        kept.push(rawToken);
      }
      found = true;
      continue;
    }
    kept.push(token.raw);
  }

  if (enabled && !found) {
    kept.push(rawToken);
  }

  return normalizeSpacing(kept);
}

export interface RepoFiltersState {
  language: string;
  timeRange: TimeRangePreset;
  timeField: 'created' | 'pushed';
  minStars: string;
  maxStars: string;
  license: string;
  topic: string;
  excludeArchived: boolean;
}

export function extractRepoFilters(query: string): RepoFiltersState {
  const tokens = tokenizeQuery(query);
  let language = '';
  let createdVal: string | undefined;
  let pushedVal: string | undefined;
  let starsVal: string | undefined;
  let license = '';
  let topic = '';
  let excludeArchived = false;

  for (const t of tokens) {
    if (t.type !== 'qualifier') continue;
    if (t.key === 'language' && !t.negated && !language) {
      language = stripQuotes(t.value);
    } else if (t.key === 'created' && !t.negated) {
      createdVal = t.value;
    } else if (t.key === 'pushed' && !t.negated) {
      pushedVal = t.value;
    } else if (t.key === 'stars' && !t.negated) {
      starsVal = t.value;
    } else if (t.key === 'license' && !t.negated) {
      license = stripQuotes(t.value);
    } else if (t.key === 'topic' && !t.negated) {
      topic = topic ? `${topic}, ${stripQuotes(t.value)}` : stripQuotes(t.value);
    } else if (t.key === 'archived' && t.value.toLowerCase() === 'false') {
      excludeArchived = true;
    }
  }

  const timeField: 'created' | 'pushed' = pushedVal && !createdVal ? 'pushed' : 'created';
  const timeRange = inferTimeRangeFromQualifier(timeField === 'pushed' ? pushedVal : createdVal);
  const { min: minStars, max: maxStars } = parseRange(starsVal);

  return {
    language,
    timeRange,
    timeField,
    minStars,
    maxStars,
    license,
    topic,
    excludeArchived,
  };
}

export interface IssueFiltersState {
  issueType: 'all' | 'issue' | 'pr';
  state: 'all' | 'open' | 'closed';
  unassigned: boolean;
  noLinkedPr: boolean;
  labels: string;
  minComments: string;
  maxComments: string;
  timeRange: TimeRangePreset;
}

export function extractIssueFilters(query: string): IssueFiltersState {
  const tokens = tokenizeQuery(query);
  let issueType: 'all' | 'issue' | 'pr' = 'all';
  let state: 'all' | 'open' | 'closed' = 'all';
  let unassigned = false;
  let noLinkedPr = false;
  const labelParts: string[] = [];
  let commentsVal: string | undefined;
  let createdVal: string | undefined;

  for (const t of tokens) {
    if (t.type !== 'qualifier') continue;
    const valLower = t.value.toLowerCase();
    if (t.key === 'is' && !t.negated) {
      if (valLower === 'issue') issueType = 'issue';
      else if (valLower === 'pr') issueType = 'pr';
      else if (valLower === 'open') state = 'open';
      else if (valLower === 'closed') state = 'closed';
    } else if (t.key === 'state' && !t.negated) {
      if (valLower === 'open' || valLower === 'closed') state = valLower;
    } else if (t.key === 'no' && !t.negated && valLower === 'assignee') {
      unassigned = true;
    } else if (t.key === 'linked' && t.negated && valLower === 'pr') {
      noLinkedPr = true;
    } else if (t.key === 'label' && !t.negated) {
      // split comma-separated labels while stripping quotes
      const items = t.value
        .split(',')
        .map((s) => stripQuotes(s.trim()))
        .filter(Boolean);
      labelParts.push(...items);
    } else if (t.key === 'comments' && !t.negated) {
      commentsVal = t.value;
    } else if (t.key === 'created' && !t.negated) {
      createdVal = t.value;
    }
  }

  const { min: minComments, max: maxComments } = parseRange(commentsVal);

  return {
    issueType,
    state,
    unassigned,
    noLinkedPr,
    labels: labelParts.join(', '),
    minComments,
    maxComments,
    timeRange: inferTimeRangeFromQualifier(createdVal),
  };
}

export interface UserFiltersState {
  language: string;
  minFollowers: string;
  minRepos: string;
  location: string;
}

export function extractUserFilters(query: string): UserFiltersState {
  const tokens = tokenizeQuery(query);
  let language = '';
  let followersVal: string | undefined;
  let reposVal: string | undefined;
  let location = '';

  for (const t of tokens) {
    if (t.type !== 'qualifier' || t.negated) continue;
    if (t.key === 'language' && !language) language = stripQuotes(t.value);
    else if (t.key === 'followers') followersVal = t.value;
    else if (t.key === 'repos') reposVal = t.value;
    else if (t.key === 'location') location = stripQuotes(t.value);
  }

  return {
    language,
    minFollowers: parseRange(followersVal).min,
    minRepos: parseRange(reposVal).min,
    location,
  };
}

/**
 * Appends `topic:<slug>` to the query if not already present (case-insensitive).
 */
export function appendTopicQualifier(query: string, topic: string): string {
  const cleaned = topic.trim();
  if (!cleaned) return query;

  const targetLower = cleaned.toLowerCase();
  const tokens = tokenizeQuery(query);
  const alreadyExists = tokens.some(
    (t) =>
      t.type === 'qualifier' &&
      !t.negated &&
      t.key === 'topic' &&
      stripQuotes(t.value).toLowerCase() === targetLower,
  );

  if (alreadyExists) return query;
  const formatted = formatQualifierValue(cleaned);
  return normalizeSpacing([...tokens.filter((t) => t.type !== 'whitespace').map((t) => t.raw), `topic:${formatted}`]);
}

/**
 * Appends `label:<name>` to the query if not already present (case-insensitive),
 * checking both standalone `label:foo` and comma-separated `label:foo,bar`.
 */
export function appendLabelQualifier(query: string, label: string): string {
  const cleaned = label.trim();
  if (!cleaned) return query;

  const targetLower = cleaned.toLowerCase();
  const tokens = tokenizeQuery(query);
  const alreadyExists = tokens.some((t) => {
    if (t.type !== 'qualifier' || t.negated || t.key !== 'label') return false;
    return t.value
      .split(',')
      .map((part) => stripQuotes(part.trim()).toLowerCase())
      .includes(targetLower);
  });

  if (alreadyExists) return query;
  const formatted = formatQualifierValue(cleaned);
  return normalizeSpacing([...tokens.filter((t) => t.type !== 'whitespace').map((t) => t.raw), `label:${formatted}`]);
}

/**
 * Extracts only the natural-language keywords (non-qualifier tokens) from a query.
 */
export function extractKeywords(query: string): string {
  const tokens = tokenizeQuery(query);
  return tokens
    .filter((t): t is KeywordToken => t.type === 'keyword')
    .map((t) => t.raw)
    .join(' ');
}

/**
 * Replaces the natural-language keywords in a query while preserving all qualifier tokens
 * in their original order.
 */
export function replaceKeywords(query: string, keywords: string): string {
  const tokens = tokenizeQuery(query);
  const qualifiers = tokens
    .filter((t): t is QualifierToken => t.type === 'qualifier')
    .map((t) => t.raw);
  const trimmedKeywords = keywords.trim();
  if (!trimmedKeywords) {
    return normalizeSpacing(qualifiers);
  }
  return normalizeSpacing([trimmedKeywords, ...qualifiers]);
}

/**
 * Removes a single topic qualifier (case-insensitive).
 */
export function removeTopicQualifier(query: string, topic: string): string {
  const targetLower = topic.trim().toLowerCase();
  const tokens = tokenizeQuery(query);
  const kept: string[] = [];

  for (const t of tokens) {
    if (t.type === 'whitespace') continue;
    if (
      t.type === 'qualifier' &&
      !t.negated &&
      t.key === 'topic' &&
      stripQuotes(t.value).toLowerCase() === targetLower
    ) {
      continue;
    }
    kept.push(t.raw);
  }

  return normalizeSpacing(kept);
}

/**
 * Removes a single label (case-insensitive), handling both standalone `label:foo`
 * and comma-separated `label:"good first issue",bounty`.
 */
export function removeLabelQualifier(query: string, label: string): string {
  const targetLower = label.trim().toLowerCase();
  const tokens = tokenizeQuery(query);
  const kept: string[] = [];

  for (const t of tokens) {
    if (t.type === 'whitespace') continue;
    if (t.type === 'qualifier' && !t.negated && t.key === 'label') {
      const remaining = t.value
        .split(',')
        .map((part) => stripQuotes(part.trim()))
        .filter((part) => part && part.toLowerCase() !== targetLower);
      if (remaining.length > 0) {
        const formatted = formatLabelsQualifierValue(remaining.join(','));
        if (formatted) kept.push(`label:${formatted}`);
      }
      continue;
    }
    kept.push(t.raw);
  }

  return normalizeSpacing(kept);
}

/**
 * Removes the first occurrence of an exact raw token (case-insensitive).
 */
export function removeExactToken(query: string, rawToken: string): string {
  const targetLower = rawToken.trim().toLowerCase();
  const tokens = tokenizeQuery(query);
  const kept: string[] = [];
  let removed = false;

  for (const t of tokens) {
    if (t.type === 'whitespace') continue;
    if (!removed && t.raw.toLowerCase() === targetLower) {
      removed = true;
      continue;
    }
    kept.push(t.raw);
  }

  return normalizeSpacing(kept);
}

/**
 * Formats a GitHub numeric range qualifier value (e.g. `>1000`, `100..500`, `<=50`)
 * into a clean human-readable string (e.g. `> 1,000`, `100 – 500`, `≤ 50`).
 */
export function formatRangeDisplay(raw: string): string {
  const cleaned = raw.trim();
  const formatNum = (n: string) => {
    const parsed = Number(n);
    return Number.isFinite(parsed) ? parsed.toLocaleString('en-US') : n;
  };

  const between = /^(\d+)\.\.(\d+)$/.exec(cleaned);
  if (between) return `${formatNum(between[1])} – ${formatNum(between[2])}`;

  const gte = /^>=(\d+)$/.exec(cleaned);
  if (gte) return `≥ ${formatNum(gte[1])}`;

  const gt = /^>(\d+)$/.exec(cleaned);
  if (gt) return `> ${formatNum(gt[1])}`;

  const lte = /^<=(\d+)$/.exec(cleaned);
  if (lte) return `≤ ${formatNum(lte[1])}`;

  const lt = /^<(\d+)$/.exec(cleaned);
  if (lt) return `< ${formatNum(lt[1])}`;

  if (/^\d+$/.test(cleaned)) return formatNum(cleaned);
  return cleaned;
}

export type FilterChipKind =
  | 'language'
  | 'stars'
  | 'created'
  | 'pushed'
  | 'license'
  | 'topic'
  | 'excludeArchived'
  | 'excludeForks'
  | 'issueType'
  | 'issueState'
  | 'label'
  | 'unassigned'
  | 'noLinkedPr'
  | 'comments'
  | 'userType'
  | 'location'
  | 'followers'
  | 'repos'
  | 'raw';

export interface VisualFilterChip {
  id: string;
  kind: FilterChipKind;
  value: string;
  raw: string;
  timePreset?: TimeRangePreset;
}

/**
 * Parses a canonical GitHub search query into an ordered list of structured visual filter chips
 * for the active dimension. Unrecognized or negated rare qualifiers are preserved as `raw` chips
 * so advanced syntax is never silently dropped.
 */
export function parseVisualChips(
  query: string,
  dimension: SearchDimension,
): VisualFilterChip[] {
  const tokens = tokenizeQuery(query);
  const chips: VisualFilterChip[] = [];
  const seenSingletons = new Set<string>();
  let idx = 0;

  const pushUnique = (kind: FilterChipKind, value: string, raw: string, timePreset?: TimeRangePreset) => {
    if (seenSingletons.has(kind)) {
      chips.push({ id: `raw-${idx++}`, kind: 'raw', value: raw, raw });
      return;
    }
    seenSingletons.add(kind);
    chips.push({ id: `${kind}-${idx++}`, kind, value, raw, timePreset });
  };

  for (const t of tokens) {
    if (t.type !== 'qualifier') continue;
    const valLower = t.value.toLowerCase();

    if (dimension === 'repositories') {
      if (!t.negated && t.key === 'language') {
        pushUnique('language', stripQuotes(t.value), t.raw);
      } else if (!t.negated && t.key === 'stars') {
        pushUnique('stars', t.value, t.raw);
      } else if (!t.negated && t.key === 'created') {
        pushUnique('created', t.value, t.raw, inferTimeRangeFromQualifier(t.value));
      } else if (!t.negated && t.key === 'pushed') {
        pushUnique('pushed', t.value, t.raw, inferTimeRangeFromQualifier(t.value));
      } else if (!t.negated && t.key === 'license') {
        pushUnique('license', stripQuotes(t.value).toLowerCase(), t.raw);
      } else if (!t.negated && t.key === 'topic') {
        chips.push({
          id: `topic-${idx++}`,
          kind: 'topic',
          value: stripQuotes(t.value),
          raw: t.raw,
        });
      } else if (!t.negated && t.key === 'archived' && valLower === 'false') {
        pushUnique('excludeArchived', 'false', t.raw);
      } else if (!t.negated && t.key === 'fork' && valLower === 'false') {
        pushUnique('excludeForks', 'false', t.raw);
      } else {
        chips.push({ id: `raw-${idx++}`, kind: 'raw', value: t.raw, raw: t.raw });
      }
    } else if (dimension === 'issues') {
      if (!t.negated && t.key === 'is' && (valLower === 'issue' || valLower === 'pr')) {
        pushUnique('issueType', valLower, t.raw);
      } else if (
        !t.negated &&
        (t.key === 'is' || t.key === 'state') &&
        (valLower === 'open' || valLower === 'closed')
      ) {
        pushUnique('issueState', valLower, t.raw);
      } else if (!t.negated && t.key === 'label') {
        const items = t.value
          .split(',')
          .map((s) => stripQuotes(s.trim()))
          .filter(Boolean);
        for (const item of items) {
          chips.push({
            id: `label-${idx++}`,
            kind: 'label',
            value: item,
            raw: t.raw,
          });
        }
      } else if (!t.negated && t.key === 'no' && valLower === 'assignee') {
        pushUnique('unassigned', 'assignee', t.raw);
      } else if (t.negated && t.key === 'linked' && valLower === 'pr') {
        pushUnique('noLinkedPr', 'pr', t.raw);
      } else if (!t.negated && t.key === 'comments') {
        pushUnique('comments', t.value, t.raw);
      } else if (!t.negated && t.key === 'created') {
        pushUnique('created', t.value, t.raw, inferTimeRangeFromQualifier(t.value));
      } else {
        chips.push({ id: `raw-${idx++}`, kind: 'raw', value: t.raw, raw: t.raw });
      }
    } else {
      // users
      if (!t.negated && t.key === 'type' && (valLower === 'user' || valLower === 'org')) {
        pushUnique('userType', valLower, t.raw);
      } else if (!t.negated && t.key === 'location') {
        pushUnique('location', stripQuotes(t.value), t.raw);
      } else if (!t.negated && t.key === 'followers') {
        pushUnique('followers', t.value, t.raw);
      } else if (!t.negated && t.key === 'repos') {
        pushUnique('repos', t.value, t.raw);
      } else if (!t.negated && t.key === 'language') {
        pushUnique('language', stripQuotes(t.value), t.raw);
      } else {
        chips.push({ id: `raw-${idx++}`, kind: 'raw', value: t.raw, raw: t.raw });
      }
    }
  }

  return chips;
}
