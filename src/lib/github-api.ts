export type SearchDimension = 'repositories' | 'issues' | 'users';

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
  homepage?: string | null;
  default_branch?: string;
  fork?: boolean;
  created_at: string;
  pushed_at: string;
  updated_at: string;
  owner: GitHubOwner;
}

export interface GitHubUserDetails {
  id: number;
  login: string;
  name?: string | null;
  avatar_url: string;
  html_url: string;
  type?: string;
  bio?: string | null;
  company?: string | null;
  location?: string | null;
  followers?: number;
  public_repos?: number;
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

export type GitHubSearchItem =
  | GitHubRepoItem
  | GitHubIssueItem
  | GitHubUserItem;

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

export const SYNC_GIST_FILENAME = 'octoprism-sync-data.json';
const SYNC_GIST_DESCRIPTION = 'OctoPrism Workbench Sync Data';

export type GistSyncErrorCode =
  | 'GIST_PERMISSION_DENIED'
  | 'GIST_AUTH_FAILED'
  | 'GIST_NOT_FOUND'
  | 'GIST_INVALID_DATA'
  | 'GIST_API_ERROR';

export class GistSyncError extends Error {
  code: GistSyncErrorCode;
  status: number;

  constructor(code: GistSyncErrorCode, status: number, message: string) {
    super(message);
    this.name = 'GistSyncError';
    this.code = code;
    this.status = status;
  }
}

export interface SyncGistMeta {
  id: string;
  html_url: string;
  updated_at: string;
}

export interface SyncGistWithContent extends SyncGistMeta {
  content: string;
}

function buildGistHeaders(token: string, jsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
  };
  if (jsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string };
    if (body?.message) return body.message;
  } catch {
    // ignore json parse errors
  }
  return `GitHub Gist API error (${response.status})`;
}

/**
 * Searches the authenticated user's gists for a private OctoPrism sync gist.
 */
export async function findSyncGist(token: string, signal?: AbortSignal): Promise<SyncGistMeta | null> {
  const cleaned = token.trim();
  if (!cleaned) {
    throw new GistSyncError('GIST_AUTH_FAILED', 401, 'Missing GitHub token');
  }

  const response = await fetch('https://api.github.com/gists?per_page=100', {
    method: 'GET',
    headers: buildGistHeaders(cleaned),
    signal,
  });

  if (!response.ok) {
    const msg = await readErrorMessage(response);
    if (response.status === 401) {
      throw new GistSyncError('GIST_AUTH_FAILED', 401, msg);
    }
    if (response.status === 403) {
      throw new GistSyncError('GIST_PERMISSION_DENIED', 403, msg);
    }
    throw new GistSyncError('GIST_API_ERROR', response.status, msg);
  }

  const list = (await response.json()) as Array<{
    id: string;
    public: boolean;
    html_url: string;
    updated_at: string;
    files?: Record<string, { filename?: string }>;
  }>;

  const matched = list.find(
    (gist) =>
      !gist.public &&
      Boolean(gist.files && Object.prototype.hasOwnProperty.call(gist.files, SYNC_GIST_FILENAME)),
  );

  if (!matched) return null;

  return {
    id: matched.id,
    html_url: matched.html_url,
    updated_at: matched.updated_at,
  };
}

/**
 * Fetches the latest content of a specific OctoPrism sync gist.
 */
export async function getSyncGist(
  token: string,
  gistId: string,
  signal?: AbortSignal,
): Promise<SyncGistWithContent> {
  const cleaned = token.trim();
  if (!cleaned) {
    throw new GistSyncError('GIST_AUTH_FAILED', 401, 'Missing GitHub token');
  }

  const response = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    method: 'GET',
    headers: buildGistHeaders(cleaned),
    signal,
  });

  if (!response.ok) {
    const msg = await readErrorMessage(response);
    if (response.status === 401) {
      throw new GistSyncError('GIST_AUTH_FAILED', 401, msg);
    }
    if (response.status === 403) {
      throw new GistSyncError('GIST_PERMISSION_DENIED', 403, msg);
    }
    if (response.status === 404) {
      throw new GistSyncError('GIST_NOT_FOUND', 404, msg);
    }
    throw new GistSyncError('GIST_API_ERROR', response.status, msg);
  }

  const data = (await response.json()) as {
    id: string;
    html_url: string;
    updated_at: string;
    files?: Record<
      string,
      { content?: string; truncated?: boolean; raw_url?: string }
    >;
  };

  const file = data.files?.[SYNC_GIST_FILENAME];
  if (!file) {
    throw new GistSyncError('GIST_INVALID_DATA', 422, 'Sync file missing in gist');
  }

  let content = file.content ?? '';
  if (file.truncated && file.raw_url) {
    const rawResp = await fetch(file.raw_url, { signal });
    if (!rawResp.ok) {
      throw new GistSyncError('GIST_API_ERROR', rawResp.status, 'Failed to fetch truncated gist');
    }
    content = await rawResp.text();
  }

  return {
    id: data.id,
    html_url: data.html_url,
    updated_at: data.updated_at,
    content,
  };
}

async function createPrivateSyncGist(
  token: string,
  serializedContent: string,
  signal?: AbortSignal,
): Promise<SyncGistMeta> {
  const response = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: buildGistHeaders(token, true),
    signal,
    body: JSON.stringify({
      description: SYNC_GIST_DESCRIPTION,
      public: false,
      files: {
        [SYNC_GIST_FILENAME]: {
          content: serializedContent,
        },
      },
    }),
  });

  if (!response.ok) {
    const msg = await readErrorMessage(response);
    if (response.status === 401) {
      throw new GistSyncError('GIST_AUTH_FAILED', 401, msg);
    }
    // Fine-grained PATs without Gists write scope return 403 or 404 on POST /gists
    if (response.status === 403 || response.status === 404) {
      throw new GistSyncError('GIST_PERMISSION_DENIED', response.status, msg);
    }
    throw new GistSyncError('GIST_API_ERROR', response.status, msg);
  }

  const data = (await response.json()) as {
    id: string;
    html_url: string;
    updated_at: string;
  };

  return {
    id: data.id,
    html_url: data.html_url,
    updated_at: data.updated_at,
  };
}

/**
 * Creates or updates the private OctoPrism sync gist.
 * If updating an existing gistId returns 404 (e.g. deleted on GitHub),
 * automatically falls back to creating a fresh private gist.
 */
export async function upsertSyncGist(
  token: string,
  serializedContent: string,
  gistId?: string | null,
  signal?: AbortSignal,
): Promise<SyncGistMeta> {
  const cleaned = token.trim();
  if (!cleaned) {
    throw new GistSyncError('GIST_AUTH_FAILED', 401, 'Missing GitHub token');
  }

  if (!gistId) {
    return createPrivateSyncGist(cleaned, serializedContent, signal);
  }

  const response = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    method: 'PATCH',
    headers: buildGistHeaders(cleaned, true),
    signal,
    body: JSON.stringify({
      description: SYNC_GIST_DESCRIPTION,
      files: {
        [SYNC_GIST_FILENAME]: {
          content: serializedContent,
        },
      },
    }),
  });

  if (response.status === 404) {
    // Gist was deleted manually on GitHub (or token lacks permission, caught inside createPrivateSyncGist)
    return createPrivateSyncGist(cleaned, serializedContent, signal);
  }

  if (!response.ok) {
    const msg = await readErrorMessage(response);
    if (response.status === 401) {
      throw new GistSyncError('GIST_AUTH_FAILED', 401, msg);
    }
    if (response.status === 403) {
      throw new GistSyncError('GIST_PERMISSION_DENIED', 403, msg);
    }
    throw new GistSyncError('GIST_API_ERROR', response.status, msg);
  }

  const data = (await response.json()) as {
    id: string;
    html_url: string;
    updated_at: string;
  };

  return {
    id: data.id,
    html_url: data.html_url,
    updated_at: data.updated_at,
  };
}

async function fetchGitHubJson<T>(
  url: string,
  options: { token?: string; signal?: AbortSignal; errorLabel: string },
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  if (options.token?.trim()) {
    headers.Authorization = `Bearer ${options.token.trim()}`;
  }

  const response = await fetch(url, {
    method: 'GET',
    headers,
    signal: options.signal,
  });

  const rateLimit = parseRateLimitHeaders(response.headers);

  if (!response.ok) {
    let message = `${options.errorLabel} (${response.status})`;
    try {
      const body = (await response.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      // ignore json parse errors
    }
    const isRateLimit =
      response.status === 429 ||
      (response.status === 403 &&
        (rateLimit?.remaining === 0 || message.toLowerCase().includes('rate limit')));
    throw new GitHubApiError(message, {
      status: response.status,
      isRateLimit,
      isAuthRequired: response.status === 401,
      rateLimit,
    });
  }

  return (await response.json()) as T;
}

/**
 * Fetches full metadata for a single repository (used by the local MCP server when
 * creating a bookmark from an "owner/name" reference).
 */
export async function fetchRepoDetails(
  fullName: string,
  token?: string,
  signal?: AbortSignal,
): Promise<GitHubRepoItem> {
  const parts = fullName.split('/').map((p) => p.trim()).filter(Boolean);
  if (parts.length !== 2) {
    throw new GitHubApiError('Invalid repository name.', { status: 400 });
  }

  return fetchGitHubJson<GitHubRepoItem>(
    `https://api.github.com/repos/${encodeURIComponent(parts[0])}/${encodeURIComponent(parts[1])}`,
    { token, signal, errorLabel: 'Failed to fetch repository' },
  );
}

/**
 * Fetches a single issue or pull request by repository full name and number.
 */
export async function fetchIssueDetails(
  fullName: string,
  issueNumber: number,
  token?: string,
  signal?: AbortSignal,
): Promise<GitHubIssueItem> {
  const parts = fullName.split('/').map((p) => p.trim()).filter(Boolean);
  if (parts.length !== 2 || !Number.isInteger(issueNumber) || issueNumber <= 0) {
    throw new GitHubApiError('Invalid issue reference.', { status: 400 });
  }

  return fetchGitHubJson<GitHubIssueItem>(
    `https://api.github.com/repos/${encodeURIComponent(parts[0])}/${encodeURIComponent(parts[1])}/issues/${issueNumber}`,
    { token, signal, errorLabel: 'Failed to fetch issue' },
  );
}

/**
 * Fetches a GitHub user profile by login.
 */
export async function fetchUserDetails(
  login: string,
  token?: string,
  signal?: AbortSignal,
): Promise<GitHubUserDetails> {
  const cleaned = login.trim();
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(cleaned)) {
    throw new GitHubApiError('Invalid GitHub login.', { status: 400 });
  }

  return fetchGitHubJson<GitHubUserDetails>(
    `https://api.github.com/users/${encodeURIComponent(cleaned)}`,
    { token, signal, errorLabel: 'Failed to fetch user' },
  );
}

/**
 * Fetches a repository's raw README markdown text.
 * Automatically reuses the user's GitHub Token when available.
 * Returns an empty string if the repository has no README (404).
 */
export async function fetchRepoReadme(
  fullName: string,
  token?: string,
  signal?: AbortSignal,
): Promise<string> {
  const parts = fullName.split('/').map((p) => p.trim()).filter(Boolean);
  if (parts.length !== 2) return '';

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.raw+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const response = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(parts[0])}/${encodeURIComponent(parts[1])}/readme`,
    {
      method: 'GET',
      headers,
      signal,
    },
  );

  if (response.status === 404) {
    return '';
  }

  if (!response.ok) {
    throw new GitHubApiError(`Failed to fetch README (${response.status})`, {
      status: response.status,
      isAuthRequired: response.status === 401,
      isRateLimit: response.status === 403 || response.status === 429,
    });
  }

  return response.text();
}

/**
 * Fetches one page of repositories starred by the authenticated user.
 */
export async function fetchAuthenticatedUserStars(params: {
  token: string;
  page?: number;
  perPage?: number;
  signal?: AbortSignal;
}): Promise<{
  items: GitHubRepoItem[];
  hasMore: boolean;
  rateLimit: RateLimitInfo | null;
}> {
  const cleaned = params.token.trim();
  if (!cleaned) {
    throw new GitHubApiError('Missing GitHub token.', {
      status: 401,
      isAuthRequired: true,
    });
  }

  const page = params.page ?? 1;
  const perPage = Math.min(Math.max(params.perPage ?? 50, 1), 100);
  const url = `https://api.github.com/user/starred?per_page=${perPage}&page=${page}&sort=created&direction=desc`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cleaned}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
    signal: params.signal,
  });

  const rateLimit = parseRateLimitHeaders(response.headers);

  if (!response.ok) {
    let message = `Failed to fetch starred repositories (${response.status})`;
    try {
      const body = (await response.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      // ignore json parse errors
    }
    throw new GitHubApiError(message, {
      status: response.status,
      isAuthRequired: response.status === 401,
      isRateLimit: response.status === 403 || response.status === 429,
      rateLimit,
    });
  }

  const data = (await response.json()) as GitHubRepoItem[];
  const items = Array.isArray(data) ? data : [];
  const linkHeader = response.headers.get('link') ?? '';
  const hasMore = linkHeader.includes('rel="next"') || items.length === perPage;

  return { items, hasMore, rateLimit };
}
