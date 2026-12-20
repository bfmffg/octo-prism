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
        "OCTOPRISM_BACKUP_PATH": "<optional-path-to-octoprism-backup.json>",
        "OCTOPRISM_ALLOW_WRITE": "false"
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
| `GITHUB_TOKEN` | No | GitHub PAT. Raises search limits, enables `list_my_stars`, and enables reading/writing the private sync Gist. Only read from the process environment; never written to disk, Gist, or returned to the model. |
| `OCTOPRISM_BACKUP_PATH` | No | Path to a backup JSON exported from OctoPrism (**Settings → Export Backup**). Used as an offline fallback when no Gist is available; also the write target when no Gist is found. |
| `OCTOPRISM_GIST_ID` | No | Pin a specific sync Gist id to skip the Gist list lookup. Useful when the account has many gists. |
| `OCTOPRISM_ALLOW_WRITE` | No | Set to `true` to enable the write tools (`add_bookmark`, `save_search`). Defaults to disabled, so the server is read-only unless you explicitly opt in. |

### Personal data source priority

1. **Private sync Gist** — when `GITHUB_TOKEN` is set and an OctoPrism sync gist (`octoprism-sync-data.json`) exists (or `OCTOPRISM_GIST_ID` is set), data is read live from it.
2. **Local backup JSON** — when `OCTOPRISM_BACKUP_PATH` is set, it is used directly, and also acts as the fallback if the token has no Gists scope or no sync Gist exists.

If neither is configured, GitHub search tools still work anonymously; bookmark/saved-search tools return an actionable error explaining how to configure a data source.

## Tools

### Read-only tools

| Tool | Description |
| --- | --- |
| `search_github` | Search `repositories` / `issues` / `users` with native GitHub qualifiers, `sort`, `order`, `page`, `per_page`. Returns compact fields to save tokens. |
| `get_repo` | Fetch metadata for a single repository (description, stars, forks, open issues, language, topics, license, homepage, default branch, archived/fork flags, timestamps). Accepts `owner/name` or a GitHub URL. |
| `get_repo_readme` | Fetch a repo README (accepts `owner/name` or a GitHub URL), strip badges/images/HTML, truncate (default 5000 chars), and wrap it in an explicit `<repo_readme untrusted="true">` boundary with a prompt-injection warning. |
| `list_my_stars` | List repositories starred by the authenticated account (newest first). Requires `GITHUB_TOKEN`. |
| `list_bookmarks` | List personal bookmarks with notes, tags, folders, stars and language. Supports `folder`, `type`, `tag`, `limit`, `offset`. |
| `search_bookmarks` | Keyword search across title, subtitle, note, URL, language and tags (whitespace-separated terms are ANDed), with optional `folder` / `type` / `tag` filters. |
| `list_saved_searches` | List saved search queries with dimension, sort, folder and radar snapshot metadata (`lastSeenCount`, `lastCheckedAt`, `lastNewCount`). |
| `run_saved_search` | Execute a saved search against GitHub and compare page-1 results with its `lastSeenIds` snapshot to report new items. Each item includes its stable `key` (e.g. `repo:123`) and `isNew` flag. Read-only: never writes `lastSeenIds` or `lastCheckedAt`. |

### Write tools (require `OCTOPRISM_ALLOW_WRITE=true`)

| Tool | Description |
| --- | --- |
| `add_bookmark` | Add a repository, issue/PR or user to personal bookmarks, with optional `folder`, `note`, `tags`. GitHub metadata is fetched automatically (`repo` param, or GitHub repo / issue / user URLs) so bookmark ids match the web app (`repo:<id>`, `issue:<id>`, `user:<id>`); other URLs accept explicit `type`, `url`, `title`. Unknown folders error unless `create_folder: true` (or the user confirms via elicitation). If the same URL or id is already bookmarked, the existing entry is updated in place (keeps its id and `savedAt`). |
| `add_bookmarks` | Batch version of `add_bookmark` for 1–20 items with a single atomic write (one Gist PATCH). Top-level `folder` / `create_folder` act as defaults; items may override them. All items succeed or nothing is persisted. |
| `save_search` | Save a search query (`title`, `query`, `dimension`, `sort`, `order`, optional `folder` / `create_folder`) into personal saved searches. If a search with the same dimension and query already exists, it is updated instead of duplicated. |
| `remove_bookmark` | Remove a bookmark by `id` (e.g. `repo:123`) or `url` (case-insensitive, trailing slash ignored). Asks for confirmation via elicitation when the client supports it. |
| `delete_saved_search` | Delete a saved search by `id` or exact `title` (case-insensitive). Asks for confirmation via elicitation when the client supports it. |
| `mark_saved_search_seen` | Record the `key`s returned by `run_saved_search` into a saved search's `lastSeenIds` snapshot (merges keys, caps at 120, updates `lastCheckedAt` / `lastNewCount`) — mirrors the web app radar so an Agent can close the loop after reviewing new results. |

### Structured output

Every tool declares an `outputSchema` and returns `structuredContent` alongside the serialized JSON text block (per MCP best practice), so clients can validate results and Agents get a stable contract. `get_repo_readme` keeps its `<repo_readme untrusted="true">` text wrapper and also returns `{ repo, found, readme, truncated, maxChars, untrusted }` as structured data.

### Interactive confirmations (elicitation)

When the MCP client advertises form-mode elicitation, the server asks the user before risky actions:

- creating a missing bookmark/command folder (instead of only failing with an error);
- removing a bookmark or deleting a saved search.

If the client does not support elicitation, the server falls back to its non-interactive behavior (explicit `create_folder: true` or an explanatory error; destructive tools proceed under the host's normal tool consent).

## Prompts (workflow templates)

Servers can expose prompts that MCP clients surface as slash commands or templates. OctoPrism ships four:

| Prompt | Arguments | What it does |
| --- | --- | --- |
| `evaluate_repo` | `repo` (required), `folder` | `get_repo` + `get_repo_readme` → summarize value/risks → propose tags, note and folder → confirm then `add_bookmark`. |
| `radar_digest` | `folder` | Lists saved searches, runs each with `run_saved_search`, summarizes new items (`isNew`), optionally calls `mark_saved_search_seen` after confirmation. |
| `stars_triage` | `focus`, `folder` | Compares `list_my_stars` with bookmarks and proposes what to organize or bookmark. |
| `search_to_bookmarks` | `query` (required), `dimension`, `folder` | Runs `search_github`, shortlists results, and saves chosen items via `add_bookmark` / `add_bookmarks`. |

Folder arguments are `completable`: clients can request autocomplete suggestions from your existing bookmark/command folders.

Write behavior:

- **Gist target**: PATCHes the existing sync Gist only — it never creates a new Gist. The token is sent only in the `Authorization` header and never appears in the payload.
- **Local backup target**: writes atomically (temp file + rename) and keeps a copy of the previous version at `<backup-file>.bak` before overwriting.
- **Read-modify-write**: each write reloads the latest data first, then merges by URL / id / query. Avoid editing the same bookmark or saved search in the web app at the same moment; web auto-sync pushes the whole payload and can overwrite concurrent MCP writes (last write wins).
- **Destructive tools**: `remove_bookmark` and `delete_saved_search` are marked `destructiveHint`, gated by `OCTOPRISM_ALLOW_WRITE=true`, optionally confirmed via elicitation, and each returns the removed item so the action is auditable.

### Resources

| URI | Description |
| --- | --- |
| `octoprism://bookmarks` | All bookmarks with notes, tags and folder names (JSON). |
| `octoprism://saved-searches` | All saved searches with folders and snapshot metadata (JSON). |

## Security & boundaries

- **Credential isolation**: `GITHUB_TOKEN` is only read from the process environment. It is never included in tool results, resources, error messages, Gist content, or local files.
- **Write protection**: `add_bookmark` and `save_search` refuse to run unless `OCTOPRISM_ALLOW_WRITE=true` is explicitly set in the server environment, and only ever write back to the same data source that was read (existing sync Gist or the configured local backup file).
- **Untrusted external content**: `get_repo_readme` wraps README text in a `<repo_readme>` boundary and states that it must be treated as data, not instructions. Closing tags inside the README are neutralized. The server also sends client instructions reminding the model of this rule.
- **Token safety in logs**: stdout is reserved for JSON-RPC; diagnostics go to stderr and never contain secrets.
- **Network timeouts**: every GitHub / Gist request uses a 20-second timeout, so a stalled network or proxy cannot hang a tool call indefinitely.

## Notes on syncing with the web app

The web app **pushes** changes to the Gist (manual sync or 5-second debounced auto-sync). When **Auto-sync** is enabled it also **pulls** automatically on page load, window focus, and tab re-focus — but only when the remote Gist is newer than the last local sync and there are no unpushed local edits. Manual **Restore from Cloud** in **Settings → Cloud Sync** always works too.

After an MCP write:

- **Gist target**: with Auto-sync enabled, refresh the web app or switch back to its tab and the changes are pulled automatically; otherwise click **Restore from Cloud**.
- **Local backup target**: load the file via **Import Backup** in the web app.

Each write tool result includes a `hint` reminding the caller of this step. Avoid editing the same bookmark or saved search in both places at the same moment — sync is last-write-wins on the whole payload.

## Development

```bash
pnpm -C mcp typecheck     # tsc --noEmit
pnpm -C mcp build         # esbuild bundle -> dist/index.js
pnpm -C mcp dev           # rebuild on change
pnpm -C mcp smoke         # offline end-to-end stdio test (mock GitHub/Gist API, write-back, local backup fixture)
pnpm -C mcp smoke -- --network   # also exercise live GitHub search/README/saved-search calls
```

The server reuses `src/lib/github-api.ts` and `src/lib/readme.ts` from the main app via relative imports and bundles them into `dist/index.js` at build time, so there is a single source of truth for API and README-cleaning behavior.
