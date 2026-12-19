import type { SearchDimension } from '@/lib/github-api';

const VALID_DIMENSIONS: readonly SearchDimension[] = [
  'repositories',
  'issues',
  'users',
];

export interface SharedSearchPayload {
  dimension: SearchDimension;
  query: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

/**
 * Encodes a search workbench state into a shareable URL hash.
 * Zero backend, zero secrets — never includes GitHub tokens or AI keys.
 */
export function buildShareSearchUrl(payload: SharedSearchPayload): string {
  const params = new URLSearchParams();
  params.set('d', payload.dimension);
  params.set('q', payload.query.trim());
  if (payload.sort) params.set('s', payload.sort);
  if (payload.order) params.set('o', payload.order);

  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}#/search?${params.toString()}`;
}

/**
 * Parses a shared search state from window.location.hash if present.
 */
export function parseShareSearchHash(hash: string): SharedSearchPayload | null {
  if (!hash || !hash.startsWith('#/search?')) return null;
  const queryPart = hash.slice('#/search?'.length);
  if (!queryPart) return null;

  try {
    const params = new URLSearchParams(queryPart);
    const rawDim = params.get('d') ?? 'repositories';
    const rawQuery = params.get('q')?.trim() ?? '';
    if (!rawQuery) return null;

    const dimension: SearchDimension = (VALID_DIMENSIONS as readonly string[]).includes(
      rawDim,
    )
      ? (rawDim as SearchDimension)
      : 'repositories';

    const sort = params.get('s')?.trim() || undefined;
    const rawOrder = params.get('o');
    const order: 'asc' | 'desc' | undefined =
      rawOrder === 'asc' || rawOrder === 'desc' ? rawOrder : undefined;

    return { dimension, query: rawQuery, sort, order };
  } catch {
    return null;
  }
}
