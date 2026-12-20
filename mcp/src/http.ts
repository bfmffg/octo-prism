/**
 * Shared HTTP timeout helper for MCP → GitHub / Gist requests.
 * Prevents a stalled network or misconfigured proxy from hanging a tool call indefinitely.
 */
export const GITHUB_TIMEOUT_MS = 20_000;

export function githubSignal(): AbortSignal {
  return AbortSignal.timeout(GITHUB_TIMEOUT_MS);
}

export function isTimeoutError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === 'TimeoutError' || err.name === 'AbortError')
  );
}
