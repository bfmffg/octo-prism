# octoprism-mcp

A lightweight local **stdio MCP server** for [OctoPrism](../README.md). It runs entirely on your machine, talks directly to `api.github.com` with Node's built-in `fetch`, and needs **no backend service** — keeping OctoPrism's zero-server, pure-frontend architecture intact.

It lets MCP-capable AI clients (Cursor, Claude Desktop, Antigravity, etc.) search GitHub, digest repository READMEs, and read your personal OctoPrism bookmarks / saved searches from the same private sync Gist the web app uses.

## Requirements

- Node.js **20+** (developed on Node 24)
- Optional: a GitHub token
  - Anonymous: GitHub search works at `10 req/min`
  - With token: search rises to `30 req/min`, `list_my_stars` works, and personal data is read from your private sync Gist
  - Fine-grained token scopes: `Public repositories: Read-only` for search/stars, plus `Account permissions → Gists: Read and write` for Gist sync

## Build

The MCP server is an independent package inside this repository; building it does not touch the root Vite frontend.

```bash
pnpm -C mcp install
pnpm -C mcp build        # outputs mcp/dist/index.js
```

## Client configuration

After building, add this to your MCP client config (Cursor `mcp.json`, Claude Desktop `claude_desktop_config.json`, Antigravity, etc.):

```json
{
  "mcpServers": {
    "octoprism": {
      "command": "node",
      "args": ["<absolute-path-to-repo>/mcp/dist/index.js"],
      "env": {
        "GITHUB_TOKEN": "github_pat_xxx",
        "OCTOPRISM_BACKUP_PATH": "<optional-path-to-octoprism-backup.json>"
      }
    }
  }
}
```

Once published to npm, you can also run it with `npx`:

```json
{
  "mcpServers": {
    "octoprism": {
      "command": "npx",
      "args": ["-y", "octoprism-mcp"],
      "env": { "GITHUB_TOKEN": "github_pat_xxx" }
    }
  }
}
```

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `GITHUB_TOKEN` | No | GitHub PAT. Raises search limits, enables `list_my_stars`, and enables reading the private sync Gist. Only read from the process environment; never written to disk, Gist, or returned to the model. |
| `OCTOPRISM_BACKUP_PATH` | No | Path to a backup JSON exported from OctoPrism (**Settings → Export Backup**). Used as an offline fallback when no Gist is available. |
| `OCTOPRISM_GIST_ID` | No | Pin a specific sync Gist id to skip the Gist list lookup. Useful when the account has many gists. |

### Personal data source priority

1. **Private sync Gist** — when `GITHUB_TOKEN` is set and an OctoPrism sync gist (`octoprism-sync-data.json`) exists (or `OCTOPRISM_GIST_ID` is set), data is read live from it.
2. **Local backup JSON** — when `OCTOPRISM_BACKUP_PATH` is set, it is used directly, and also acts as the fallback if the token has no Gists scope or no sync Gist exists.

If neither is configured, GitHub search tools still work anonymously; bookmark/saved-search tools return an actionable error explaining how to configure a data source.

## Tools (Phase 1 · read-only)

| Tool | Description |
| --- | --- |
| `search_github` | Search `repositories` / `issues` / `users` with native GitHub qualifiers, `sort`, `order`, `page`, `per_page`. Returns compact fields to save tokens. |
| `get_repo_readme` | Fetch a repo README (accepts `owner/name` or a GitHub URL), strip badges/images/HTML, truncate (default 5000 chars), and wrap it in an explicit `<repo_readme untrusted="true">` boundary with a prompt-injection warning. |
| `list_my_stars` | List repositories starred by the authenticated account (newest first). Requires `GITHUB_TOKEN`. |
| `list_bookmarks` | List personal bookmarks with notes, tags, folders, stars and language. Supports `folder`, `type`, `tag`, `limit`, `offset`. |
| `search_bookmarks` | Keyword search across title, subtitle, note, URL, language and tags (whitespace-separated terms are ANDed), with optional `folder` / `type` / `tag` filters. |
| `list_saved_searches` | List saved search queries with dimension, sort, folder and radar snapshot metadata (`lastSeenCount`, `lastCheckedAt`, `lastNewCount`). |
| `run_saved_search` | Execute a saved search against GitHub and compare page-1 results with its `lastSeenIds` snapshot to report new items. Read-only: never writes `lastSeenIds` or `lastCheckedAt`. |

### Resources

| URI | Description |
| --- | --- |
| `octoprism://bookmarks` | All bookmarks with notes, tags and folder names (JSON). |
| `octoprism://saved-searches` | All saved searches with folders and snapshot metadata (JSON). |

## Security & boundaries

- **Credential isolation**: `GITHUB_TOKEN` is only read from the process environment. It is never included in tool results, resources, error messages, Gist content, or local files.
- **Read-only by design**: Phase 1 exposes no write tools. Any future write tool (`add_bookmark`, `save_search`) will require an explicit opt-in such as `OCTOPRISM_ALLOW_WRITE=true`.
- **Untrusted external content**: `get_repo_readme` wraps README text in a `<repo_readme>` boundary and states that it must be treated as data, not instructions. Closing tags inside the README are neutralized.
- **Token safety in logs**: stdout is reserved for JSON-RPC; diagnostics go to stderr and never contain secrets.

## Notes on syncing with the web app

The web app currently **pushes** changes to the Gist (manual sync or 5-second debounced auto-sync) and **pulls** only when you click **Restore from Cloud** in **Settings → Cloud Sync**. Phase 1 only reads the Gist, so anything you add in the web app is visible to the MCP server immediately after it syncs; there are no MCP-side writes yet.

## Development

```bash
pnpm -C mcp typecheck     # tsc --noEmit
pnpm -C mcp build         # esbuild bundle -> dist/index.js
pnpm -C mcp dev           # rebuild on change
pnpm -C mcp smoke         # offline end-to-end stdio test (mock README + local backup fixture)
pnpm -C mcp smoke -- --network   # also exercise live GitHub search/README/saved-search calls
```

The server reuses `src/lib/github-api.ts` and `src/lib/readme.ts` from the main app via relative imports and bundles them into `dist/index.js` at build time, so there is a single source of truth for API and README-cleaning behavior.
