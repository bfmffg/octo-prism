import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

function supportsFormElicitation(server: McpServer): boolean {
  const capabilities = server.server.getClientCapabilities();
  const elicitation = capabilities?.elicitation;
  if (!elicitation) return false;
  // Per spec, an empty `elicitation: {}` means form mode is supported.
  if (elicitation.form !== undefined) return true;
  return elicitation.url === undefined;
}

/**
 * Asks the user for a boolean confirmation through MCP elicitation (form mode).
 * Returns:
 * - true  → user accepted and checked the field
 * - false → user declined/cancelled
 * - null  → client does not support form elicitation, or the request failed
 *           (callers should fall back to their non-interactive behavior)
 */
export async function askConfirmation(
  server: McpServer,
  message: string,
  field: string,
  title: string,
): Promise<boolean | null> {
  if (!supportsFormElicitation(server)) return null;

  try {
    const result = await server.server.elicitInput({
      message,
      requestedSchema: {
        type: 'object',
        properties: {
          [field]: {
            type: 'boolean',
            title,
            default: false,
          },
        },
        required: [field],
      },
    });
    if (result.action !== 'accept') return false;
    return result.content?.[field] === true;
  } catch {
    return null;
  }
}
