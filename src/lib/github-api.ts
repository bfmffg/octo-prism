export type SearchDimension = 'repositories' | 'issues' | 'users' | 'code';

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number; // unix timestamp in seconds
  updatedAt: number;
}

export interface GitHubOwner {
  login: string;
  avatar_url: string;
  html_url: string;
  type?: string;
}

export interface GitHubAuthenticatedUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

export interface GitHubRepoItem {
  id: number;
  full_name: string;
  name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  language: string | null;
  topics?: string[];
  license: { key: string; name: string; spdx_id: string | null } | null;
  archived: boolean;
  created_at: string;
  pushed_at: string;
  updated_at: string;
  owner: GitHubOwner;
}

export interface GitHubLabel {
  id?: number;
  name: string;
  color?: string;
  description?: string | null;
}

export interface GitHubIssueItem {
  id: number;
  number: number;
  title: string;
  html_url: string;
  repository_url: string;
  state: 'open' | 'closed';
  comments: number;
  created_at: string;
  updated_at: string;
  user: GitHubOwner;
  assignee: GitHubOwner | null;
  assignees?: GitHubOwner[];
  labels: GitHubLabel[];
  pull_request?: {
    url: string;
    html_url: string;
  };
}

export interface GitHubUserItem {
  id: number;
  login: string;
  avatar_url: string;
  html_url: string;
  type: string;
  score: number;
}

export interface GitHubCodeItem {
  name: string;
  path: string;
  sha: string;
  html_url: string;
  repository: {
    id: number;
    full_name: string;
    html_url: string;
    description: string | null;
    owner: GitHubOwner;
  };
}

export type GitHubSearchItem =
  | GitHubRepoItem
  | GitHubIssueItem
  | GitHubUserItem
  | GitHubCodeItem;

export interface GitHubSearchResponse<T = GitHubSearchItem> {
  total_count: number;
  incomplete_results: boolean;
  items: T[];
  rateLimit: RateLimitInfo | null;
}

export class GitHubApiError extends Error {
  status: number;
  isRateLimit: boolean;
  isAuthRequired: boolean;
  rateLimit: RateLimitInfo | null;

  constructor(
    message: string,
    options: {
      status: number;
      isRateLimit?: boolean;
      isAuthRequired?: boolean;
      rateLimit?: RateLimitInfo | null;
    },
  ) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = options.status;
    this.isRateLimit = Boolean(options.isRateLimit);
    this.isAuthRequired = Boolean(options.isAuthRequired);
    this.rateLimit = options.rateLimit ?? null;
  }
}

function parseRateLimitHeaders(headers: Headers): RateLimitInfo | null {
  const limitRaw = headers.get('x-ratelimit-limit');
  const remainingRaw = headers.get('x-ratelimit-remaining');
  const resetRaw = headers.get('x-ratelimit-reset');

  if (remainingRaw === null || resetRaw === null) {
    return null;
  }

  const limit = Number(limitRaw ?? 10);
  const remaining = Number(remainingRaw);
  const reset = Number(resetRaw);

  if (Number.isNaN(remaining) || Number.isNaN(reset)) {
    return null;
  }

  return {
    limit: Number.isNaN(limit) ? 10 : limit,
    remaining,
    reset,
    updatedAt: Date.now(),
  };
}

export interface SearchGitHubParams {
  dimension: SearchDimension;
  query: string;
  sort?: string;
  order?: 'desc' | 'asc';
  page?: number;
  perPage?: number;
  token?: string;
  signal?: AbortSignal;
  onRateLimit?: (info: RateLimitInfo) => void;
}

const ENDPOINT_MAP: Record<SearchDimension, string> = {
  repositories: 'https://api.github.com/search/repositories',
  issues: 'https://api.github.com/search/issues',
  users: 'https://api.github.com/search/users',
  code: 'https://api.github.com/search/code',
};

export async function searchGitHub<T = GitHubSearchItem>({
  dimension,
  query,
  sort,
  order = 'desc',
  page = 1,
  perPage = 20,
  token,
  signal,
  onRateLimit,
}: SearchGitHubParams): Promise<GitHubSearchResponse<T>> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      total_count: 0,
      incomplete_results: false,
      items: [],
      rateLimit: null,
    };
  }

  if (dimension === 'code' && !token?.trim()) {
    throw new GitHubApiError('GitHub Code Search requires a personal access token.', {
      status: 401,
      isAuthRequired: true,
    });
  }

  const url = new URL(ENDPOINT_MAP[dimension]);
  url.searchParams.set('q', trimmed);
  if (sort && sort !== 'best-match') {
    url.searchParams.set('sort', sort);
    url.searchParams.set('order', order);
  }
  url.searchParams.set('page', String(page));
  url.searchParams.set('per_page', String(perPage));

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers,
    signal,
  });

  const rateLimit = parseRateLimitHeaders(response.headers);
  if (rateLimit && onRateLimit) {
    onRateLimit(rateLimit);
  }

  if (!response.ok) {
    let errorMessage = `GitHub API error (${response.status})`;
    try {
      const body = (await response.json()) as { message?: string };
      if (body?.message) {
        errorMessage = body.message;
      }
    } catch {
      // ignore json parse failure
    }

    const isRateLimit =
      response.status === 429 ||
      (response.status === 403 &&
        (rateLimit?.remaining === 0 || errorMessage.toLowerCase().includes('rate limit')));

    throw new GitHubApiError(errorMessage, {
      status: response.status,
      isRateLimit,
      isAuthRequired: response.status === 401,
      rateLimit,
    });
  }

  const data = (await response.json()) as {
    total_count: number;
    incomplete_results: boolean;
    items: T[];
  };

  return {
    total_count: data.total_count ?? 0,
    incomplete_results: Boolean(data.incomplete_results),
    items: data.items ?? [],
    rateLimit,
  };
}

export function buildGitHubWebSearchUrl(
  dimension: SearchDimension,
  query: string,
  sort?: string,
  order: 'desc' | 'asc' = 'desc',
): string {
  const url = new URL('https://github.com/search');
  url.searchParams.set('q', query.trim());
  url.searchParams.set('type', dimension);
  if (sort && sort !== 'best-match') {
    url.searchParams.set('s', sort);
    url.searchParams.set('o', order);
  }
  return url.toString();
}

export function extractRepoNameFromApiUrl(repositoryUrl: string): string {
  const marker = '/repos/';
  const idx = repositoryUrl.indexOf(marker);
  if (idx === -1) return repositoryUrl;
  return repositoryUrl.slice(idx + marker.length);
}

/**
 * Fetches current GitHub Search API rate limit without consuming search quota.
 * Throws GitHubApiError(401) if the provided token is invalid or expired.
 */
export async function fetchSearchRateLimit(token?: string): Promise<RateLimitInfo | null> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const response = await fetch('https://api.github.com/rate_limit', {
    method: 'GET',
    headers,
  });

  if (response.status === 401) {
    throw new GitHubApiError('Bad credentials', {
      status: 401,
      isAuthRequired: true,
    });
  }

  if (!response.ok) {
    return null;
  }

  const body = (await response.json()) as {
    resources?: {
      search?: { limit?: number; remaining?: number; reset?: number };
    };
  };

  const search = body?.resources?.search;
  if (
    !search ||
    typeof search.limit !== 'number' ||
    typeof search.remaining !== 'number' ||
    typeof search.reset !== 'number'
  ) {
    return null;
  }

  return {
    limit: search.limit,
    remaining: search.remaining,
    reset: search.reset,
    updatedAt: Date.now(),
  };
}

/**
 * Verifies a GitHub Personal Access Token by fetching the authenticated user profile.
 * Throws GitHubApiError(401) if the token is invalid or expired.
 */
export async function fetchAuthenticatedUser(
  token: string,
): Promise<GitHubAuthenticatedUser> {
  const cleaned = token.trim();
  if (!cleaned) {
    throw new GitHubApiError('Token is empty.', {
      status: 401,
      isAuthRequired: true,
    });
  }

  const response = await fetch('https://api.github.com/user', {
    method: 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${cleaned}`,
    },
  });

  if (!response.ok) {
    let message = `GitHub API error (${response.status})`;
    try {
      const body = (await response.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      // ignore json parse errors
    }
    throw new GitHubApiError(message, {
      status: response.status,
      isAuthRequired: response.status === 401,
    });
  }

  const data = (await response.json()) as {
    login?: string;
    name?: string | null;
    avatar_url?: string;
    html_url?: string;
  };

  if (!data.login) {
    throw new GitHubApiError('Invalid GitHub user response.', {
      status: 500,
    });
  }

  return {
    login: data.login,
    name: data.name ?? null,
    avatar_url: data.avatar_url ?? '',
    html_url: data.html_url ?? `https://github.com/${data.login}`,
  };
}
