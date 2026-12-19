/**
 * Pure README cleaning helpers shared by the browser AI client and the local MCP server.
 * Keep this module free of browser globals and path aliases so it can run in Node directly.
 */

export const MAX_README_CHARS = 5000;

/**
 * Strips noisy HTML tags, scripts/styles, comments, and Markdown image badges from a README,
 * then truncates to 5000 characters to control latency and token cost.
 */
export function cleanAndTruncateReadme(raw: string, maxChars = MAX_README_CHARS): string {
  if (!raw) return '';
  const cleaned = raw
    // Remove HTML comments
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // Remove script/style blocks
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    // Remove markdown badge links: [![alt](img)](href)
    .replace(/\[!\[[^\]]*]\([^)]*\)]\([^)]*\)/g, ' ')
    // Remove markdown images: ![alt](img)
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    // Strip remaining HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Collapse whitespace
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (cleaned.length <= maxChars) return cleaned;
  return cleaned.slice(0, maxChars).trim();
}
