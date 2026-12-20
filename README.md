<div align="center">

# OctoPrism

**A pure-frontend, zero-backend, privacy-first visual GitHub search & personal bookmark workbench.**
No need to memorize search syntax — click to filter Repositories, Issues & PRs, and Developers with precision.

**English** | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-zinc.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178c6.svg)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg)](https://tailwindcss.com)

**[Live Demo](https://bfmffg.github.io/octo-prism/)** · [Highlights](#highlights) · [Screenshots](#screenshots) · [Quick Start](#quick-start) · [FAQ](#faq) · [Local Development](#local-development)

</div>

---

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/01-home-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/06-home-light.png" />
    <img alt="OctoPrism Workbench Preview" src="./docs/screenshots/01-home-dark.png" width="880" />
  </picture>
  <br />
  <sub>Automatically adapts to your GitHub theme (Dark & Light modes supported).</sub>
</div>

## Live Demo

Open directly in your browser — pure frontend, zero backend, no installation required:

**https://bfmffg.github.io/octo-prism/**

## Highlights

- **Visual Filter Search (No Syntax Memorization)** — Type natural keywords in the main search bar and compose criteria with clickable, removable **visual filter chips** via `+ Add Filter`. Power users can click `</>` anytime to expand the collapsible **Advanced Syntax Bar** with live highlighting, bidirectional sync, and one-click copy.
- **Three Core Dimensions & Curated Presets** — Purpose-built workflows for **Repositories**, **Issues & PRs**, and **Users**. Ships with 3 dynamically dated presets (**Trending New Repos**, **Good First Issues**, **Active Developers**), all locally customizable, hideable, and restorable in one click.
- **Personal Asset Management** — Save recurring search workflows into **Saved Searches** with custom folders, and collect repos, issues, or developers in **Bookmarks** with folders, private notes, and custom tags. Click any `topic` or `label` on result cards to refine your query instantly.
- **Zero-Backend & Privacy-First** — Connects directly from your browser to `api.github.com` with no intermediary server. Works anonymously out of the box; optional Fine-grained Personal Access Tokens stay strictly in your local browser storage.
- **Free Private Cloud Sync & Offline Backup** — Grant `Gists` read/write permission to sync across devices via your own **GitHub Secret Gist** (manual upload/restore, 5-second debounced auto-upload, and automatic pull of newer remote changes on page load or tab focus, with automatic cloud backup discovery on new devices). Also supports one-click **Export Backup / Import Backup** files and gentle periodic backup reminders. All cloud syncs and backup files **strictly exclude your token and account credentials**.
- **Minimalist Keyboard-First Experience** — Zinc-inspired dark theme by default with instant Light/Dark switching, live `English` / `简体中文` toggle, and a `⌘K` / `Ctrl K` Command Palette for rapid navigation.

## Screenshots

| Visual Filter Popover (`+ Add Filter`) | Bidirectional Advanced Syntax (`</>`) |
| :---: | :---: |
| ![Visual Filter Popover](./docs/screenshots/02-filter-popover.png) | ![Advanced Syntax Bar](./docs/screenshots/03-query-mode.png) |
| Pick languages, stars, dates, licenses, and toggles without typing qualifiers. | Toggle `</>` to inspect or edit native GitHub syntax with live two-way sync. |

| Issues & PRs Discovery | Personal Bookmarks & Notes |
| :---: | :---: |
| ![Issues and PRs Tab](./docs/screenshots/04-issues-tab.png) | ![Personal Bookmarks](./docs/screenshots/05-bookmarks.png) |
| Find unassigned, PR-free `good first issue` opportunities in one click. | Organize bookmarked repos, issues, and devs with folders, private notes, and tags. |

<details>
<summary><strong>Preview Dark & Light Themes Side by Side</strong></summary>

| Dark Mode (Default) | Light Mode |
| :---: | :---: |
| ![Dark Mode](./docs/screenshots/01-home-dark.png) | ![Light Mode](./docs/screenshots/06-home-light.png) |

</details>

## Quick Start

1. **Ready Out of the Box** — Open [OctoPrism](https://bfmffg.github.io/octo-prism/) to explore the 3 built-in curated presets immediately (anonymous access supports `10 req/min`).
2. **Connect a GitHub Token (Optional)** — Open **Settings** and click **Create New Token** (or **Manage Existing Tokens**). A Fine-grained Token with default `Public repositories` read-only access boosts search limits to `30 req/min`; to also enable cross-device cloud sync, set `Account permissions → Gists` to `Read and write`.
3. **Build Your Personal Workbench** — Tailor **Curated Presets** locally (or reset to defaults anytime); save high-frequency queries into **Saved Searches** by folder; bookmark repos, issues, or developers into **Bookmarks** with private notes and tags.
4. **Sync & Backup Across Devices** — Enable **Auto-sync** in **Settings → Cloud Sync** to roam seamlessly via your private GitHub Gist: local edits upload 5s after changes, and newer remote changes are pulled automatically on page load or when you return to the tab (skipped while local edits are pending). You can also use **Export Backup / Import Backup** anytime for offline archiving.

## MCP Server (Agent Integration)

OctoPrism also ships an optional local **stdio MCP server** in [`mcp/`](./mcp/README.md). It talks directly to `api.github.com` with Node's built-in `fetch` — no backend required — and lets MCP-capable AI clients (Cursor, Claude Desktop, Antigravity, etc.) search GitHub, read cleaned READMEs, and access your OctoPrism bookmarks and saved searches from your private sync Gist (or a local backup file).

```bash
pnpm -C mcp install
pnpm -C mcp build
```

Add it to your MCP client config:

```json
{
  "mcpServers": {
    "octoprism": {
      "command": "node",
      "args": ["<absolute-path-to-repo>/mcp/dist/index.js"],
      "env": {
        "GITHUB_TOKEN": "github_pat_xxx",
        "OCTOPRISM_ALLOW_WRITE": "false"
      }
    }
  }
}
```

`GITHUB_TOKEN` is optional (anonymous GitHub search still works at `10 req/min`); setting `OCTOPRISM_BACKUP_PATH` points the server at an exported backup file instead of Gist sync. Read-only tools: `search_github`, `get_repo`, `get_repo_readme`, `list_my_stars`, `list_bookmarks`, `search_bookmarks`, `list_saved_searches`, `run_saved_search`, plus the `octoprism://bookmarks` and `octoprism://saved-searches` resources. Write tools `add_bookmark`, `add_bookmarks`, `save_search`, `remove_bookmark`, `delete_saved_search` and `mark_saved_search_seen` write back to the private sync Gist (or the local backup file, with an atomic write and `.bak` copy) and stay disabled unless `OCTOPRISM_ALLOW_WRITE=true` is set. Workflow prompts (`evaluate_repo`, `radar_digest`, `stars_triage`, `search_to_bookmarks`), structured tool output, and elicitation-based confirmations are also included. See [`mcp/README.md`](./mcp/README.md) for the full tool table, environment variables, and security notes.

## FAQ

<details>
<summary><strong>How do I view a Token I created earlier? What if I forgot it?</strong></summary>

GitHub only displays the plaintext token **once** at creation time and never lets you view it again. Simply open **Manage Existing Tokens** in Settings (or visit `github.com/settings/personal-access-tokens`), select your token, and click **Regenerate token** — all of your original permissions are preserved automatically.
</details>

<details>
<summary><strong>Will editing or hiding default presets affect other users? How do I restore them?</strong></summary>

No. OctoPrism is 100% pure frontend and stores your edits and hidden presets strictly in your own browser. Whenever any default preset is edited or hidden, a subtle **Reset** button appears next to the **Curated Presets** header in the sidebar to restore the 3 factory presets in one click.
</details>

<details>
<summary><strong>Where is my data stored? Will clearing browser cache erase it?</strong></summary>

By default, all saved searches, bookmarks, notes, and preset customizations are stored locally in your browser. Clearing browser site data or switching devices will reset local storage. We recommend enabling **Private Gist Cloud Sync** or periodically exporting a local backup file in Settings.
</details>

<details>
<summary><strong>Why does my sync Gist only show 10 lines on the Gist list page, or look empty inside?</strong></summary>

GitHub's Gist list page only previews the first 10 lines by default — click the filename to inspect the full content. Additionally, the 3 built-in factory presets are not duplicated into sync storage; concrete entries appear once you save custom searches, bookmark items, or customize presets.
</details>

<details>
<summary><strong>Are Private Gist sync and local backup files safe? Will they leak my Token?</strong></summary>

Yes, they are designed with privacy first. Both cloud sync data and exported local backup files **strictly exclude your GitHub Token and account credentials**. Cloud sync is stored exclusively in a **Secret Gist** visible only to your GitHub account and never listed on your public profile.
</details>

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Vite 8 + React 19 + TypeScript (Pure ESM) |
| Styling & UI | Tailwind CSS v4 + shadcn/ui + Lucide Icons |
| State & Persistence | Zustand (`persist` to `localStorage`) |
| Data Fetching & Cache | TanStack Query (React Query) |
| Command Palette | `cmdk` |
| Internationalization | `i18next` + `react-i18next` (`en-US` & `zh-CN`) |

## Local Development

### Prerequisites

- **Node.js** `>= 20` (verified on **Node.js v24**)
- **pnpm** `>= 9`

```bash
# 1. Clone the repository
git clone https://github.com/bfmffg/octo-prism.git
cd octo-prism

# 2. Install dependencies
pnpm install

# 3. Start the dev server
pnpm dev

# Typecheck & production build
pnpm typecheck
pnpm build
```

### Regenerating Documentation Screenshots

OctoPrism includes a lightweight Playwright script (`scripts/capture-docs.mjs`) that boots a local Vite server, opens an incognito browser context with non-sensitive demo data, and regenerates all 6 retina screenshots under `docs/screenshots/`:

```bash
pnpm capture:docs
```

## License

Released under the [MIT License](./LICENSE).
