import {
  extractRepoNameFromApiUrl,
  type GitHubIssueItem,
  type GitHubRepoItem,
  type GitHubSearchItem,
  type GitHubUserItem,
  type RateLimitInfo,
  type SearchDimension,
} from '../../src/lib/github-api.ts';

export interface CompactRateLimit {
  limit: number;
  remaining: number;
  resetAt: string;
}

export function formatRateLimit(info: RateLimitInfo | null | undefined): CompactRateLimit | undefined {
  if (!info) return undefined;
  return {
    limit: info.limit,
    remaining: info.remaining,
    resetAt: new Date(info.reset * 1000).toISOString(),
  };
}

export function compactRepo(repo: GitHubRepoItem) {
  return {
    fullName: repo.full_name,
    url: repo.html_url,
    description: repo.description ?? undefined,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    language: repo.language ?? undefined,
    topics:
      Array.isArray(repo.topics) && repo.topics.length > 0
        ? repo.topics.slice(0, 8)
        : undefined,
    archived: repo.archived || undefined,
    pushedAt: repo.pushed_at,
    updatedAt: repo.updated_at,
  };
}

export function compactIssue(issue: GitHubIssueItem) {
  return {
    title: issue.title,
    url: issue.html_url,
    repository: extractRepoNameFromApiUrl(issue.repository_url),
    number: issue.number,
    state: issue.state,
    isPullRequest: Boolean(issue.pull_request) || undefined,
    comments: issue.comments,
    labels:
      Array.isArray(issue.labels) && issue.labels.length > 0
        ? issue.labels.slice(0, 8).map((label) => label.name)
        : undefined,
    author: issue.user?.login,
    updatedAt: issue.updated_at,
  };
}

export function compactUser(user: GitHubUserItem) {
  return {
    login: user.login,
    url: user.html_url,
    type: user.type,
    score: user.score,
  };
}

export function compactSearchItem(dimension: SearchDimension, item: GitHubSearchItem) {
  if (dimension === 'repositories') return compactRepo(item as GitHubRepoItem);
  if (dimension === 'issues') return compactIssue(item as GitHubIssueItem);
  return compactUser(item as GitHubUserItem);
}

/**
 * Stable item key matching the web app's lastSeenIds format (`repo:123`, `issue:456`, `user:789`).
 */
export function itemKey(dimension: SearchDimension, item: GitHubSearchItem): string {
  if (dimension === 'repositories') return `repo:${(item as GitHubRepoItem).id}`;
  if (dimension === 'issues') return `issue:${(item as GitHubIssueItem).id}`;
  return `user:${(item as GitHubUserItem).id}`;
}

export interface ToolTextResult {
  [key: string]: unknown;
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export function jsonResult(data: unknown, isError = false): ToolTextResult {
  const isPlainObject =
    Boolean(data) && typeof data === 'object' && !Array.isArray(data);
  return {
    content: [{ type: 'text', text: JSON.stringify(data) }],
    // Spec best practice: return structuredContent alongside the serialized JSON text.
    ...(!isError && isPlainObject ? { structuredContent: data as Record<string, unknown> } : {}),
    ...(isError ? { isError: true } : {}),
  };
}

export function textResult(
  text: string,
  isError = false,
  structuredContent?: Record<string, unknown>,
): ToolTextResult {
  return {
    content: [{ type: 'text', text }],
    ...(!isError && structuredContent ? { structuredContent } : {}),
    ...(isError ? { isError: true } : {}),
  };
}
