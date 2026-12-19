#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadConfig } from './config.ts';
import { createOctoPrismServer } from './server.ts';

async function main() {
  const config = loadConfig();
  const server = createOctoPrismServer(config);
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // stdout is reserved for JSON-RPC; all diagnostics go to stderr.
  const authHint = config.token ? 'GITHUB_TOKEN set' : 'anonymous search (10 req/min)';
  const dataHint = config.backupPath ? ' · local backup fallback configured' : '';
  const writeHint = config.allowWrite ? ' · write tools enabled' : ' · read-only';
  console.error(`[octoprism-mcp] v0.1.0 ready · ${authHint}${dataHint}${writeHint}`);
}

main().catch((err) => {
  console.error('[octoprism-mcp] fatal:', err instanceof Error ? err.message : err);
  process.exit(1);
});
