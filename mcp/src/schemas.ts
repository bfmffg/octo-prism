import { z } from 'zod';

/**
 * Output schemas for all MCP tools. Every success result also includes a serialized
 * JSON text block (for backwards compatibility), while structuredContent is validated
 * against these schemas by the SDK and by modern clients.
 */

export const dataSourceSchema = z.looseObject({
  kind: z.enum(['gist', 'local']),
  location: z.string(),
  gistId: z.string().optional(),
  updatedAt: z.string().optional(),
});

export const rateLimitSchema = z.looseObject({
  limit: z.number(),
  remaining: z.number(),
  resetAt: z.string(),
});

export const folderSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  createdAt: z.number(),
});

export const folderSummarySchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  count: z.number(),
});

export const bookmarkSchema = z.looseObject({
  id: z.string(),
  type: z.enum(['repo', 'issue', 'user']),
  title: z.string(),
  subtitle: z.string(),
  url: z.string(),
  avatarUrl: z.string().optional(),
  language: z.string().nullable().optional(),
  stars: z.number().optional(),
  folderId: z.string().nullable().optional(),
  note: z.string().optional(),
  tags: z.array(z.string()).optional(),
  savedAt: z.number(),
  folderName: z.string().nullable(),
});

export const savedSearchSchema = z.looseObject({
  id: z.string(),
  title: z.string(),
  dimension: z.enum(['repositories', 'issues', 'users']),
  query: z.string(),
  sort: z.string(),
  order: z.enum(['desc', 'asc']),
  folderId: z.string().nullable(),
  folderName: z.string().nullable(),
  createdAt: z.number(),
  lastCheckedAt: z.number().nullable(),
  lastNewCount: z.number().nullable(),
  lastSeenCount: z.number(),
});

const looseItemSchema = z.looseObject({});

export const searchGithubOutputSchema = z.looseObject({
  dimension: z.enum(['repositories', 'issues', 'users']),
  query: z.string(),
  page: z.number(),
  perPage: z.number(),
  totalCount: z.number(),
  incompleteResults: z.boolean(),
  rateLimit: rateLimitSchema.optional(),
  items: z.array(looseItemSchema),
});

export const getRepoOutputSchema = z.looseObject({
  fullName: z.string(),
  url: z.string(),
  stars: z.number(),
  forks: z.number(),
  openIssues: z.number(),
  archived: z.boolean(),
  topics: z.array(z.string()),
  owner: z.looseObject({
    login: z.string().optional(),
    url: z.string().optional(),
    avatarUrl: z.string().optional(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
  pushedAt: z.string(),
});

export const getRepoReadmeOutputSchema = z.looseObject({
  repo: z.string(),
  found: z.boolean(),
  readme: z.string(),
  truncated: z.boolean(),
  maxChars: z.number(),
  untrusted: z.literal(true),
});

export const listMyStarsOutputSchema = z.looseObject({
  page: z.number(),
  perPage: z.number(),
  hasMore: z.boolean(),
  rateLimit: rateLimitSchema.optional(),
  items: z.array(looseItemSchema),
});

export const listBookmarksOutputSchema = z.looseObject({
  source: dataSourceSchema,
  total: z.number(),
  returned: z.number(),
  offset: z.number(),
  limit: z.number(),
  folders: z.array(folderSummarySchema),
  bookmarks: z.array(bookmarkSchema),
});

export const searchBookmarksOutputSchema = z.looseObject({
  source: dataSourceSchema,
  keyword: z.string(),
  total: z.number(),
  returned: z.number(),
  offset: z.number(),
  limit: z.number(),
  bookmarks: z.array(bookmarkSchema),
});

export const listSavedSearchesOutputSchema = z.looseObject({
  source: dataSourceSchema,
  total: z.number(),
  folders: z.array(folderSummarySchema),
  savedSearches: z.array(savedSearchSchema),
});

export const runSavedSearchOutputSchema = z.looseObject({
  source: dataSourceSchema,
  command: savedSearchSchema,
  page: z.number(),
  perPage: z.number(),
  totalCount: z.number(),
  incompleteResults: z.boolean(),
  rateLimit: rateLimitSchema.optional(),
  hasBaseline: z.boolean(),
  newCount: z.number().nullable(),
  newItems: z.array(looseItemSchema),
  items: z.array(looseItemSchema),
  note: z.string(),
});

export const addBookmarkOutputSchema = z.looseObject({
  action: z.enum(['created', 'updated']),
  source: dataSourceSchema,
  bookmark: bookmarkSchema,
  folderCreated: folderSchema.optional(),
  metadataFetched: z.boolean().optional(),
  warning: z.string().optional(),
  hint: z.string(),
});

export const addBookmarksOutputSchema = z.looseObject({
  source: dataSourceSchema,
  created: z.number(),
  updated: z.number(),
  total: z.number(),
  results: z.array(
    z.looseObject({
      action: z.enum(['created', 'updated']),
      bookmark: bookmarkSchema,
      folderCreated: folderSchema.optional(),
      metadataFetched: z.boolean().optional(),
      warning: z.string().optional(),
    }),
  ),
  hint: z.string(),
});

export const saveSearchOutputSchema = z.looseObject({
  action: z.enum(['created', 'updated']),
  source: dataSourceSchema,
  savedSearch: savedSearchSchema,
  folderCreated: folderSchema.optional(),
  hint: z.string(),
});

export const removeBookmarkOutputSchema = z.looseObject({
  action: z.literal('removed'),
  source: dataSourceSchema,
  removed: bookmarkSchema,
  remainingCount: z.number(),
  hint: z.string(),
});

export const deleteSavedSearchOutputSchema = z.looseObject({
  action: z.literal('deleted'),
  source: dataSourceSchema,
  deleted: savedSearchSchema,
  remainingCount: z.number(),
  hint: z.string(),
});

export const markSavedSearchSeenOutputSchema = z.looseObject({
  action: z.literal('updated'),
  source: dataSourceSchema,
  savedSearch: savedSearchSchema,
  newCount: z.number(),
  seenCount: z.number(),
  hint: z.string(),
});
