<div align="center">

# OctoPrism

**A minimalist, keyboard-first GitHub advanced search & bookmark workbench.**

**English** | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-zinc.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178c6.svg)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg)](https://tailwindcss.com)

**[Live Demo](https://bfmffg.github.io/octo-prism/)** · [Highlights](#highlights) · [Quick Start](#quick-start) · [FAQ](#faq) · [Local Development](#local-development)

</div>

---

<div align="center">
  <img src="./docs/preview.png" alt="OctoPrism Workbench Preview" width="880" />
</div>

## Live Demo

Try OctoPrism directly in your browser (pure frontend, zero installation):

**https://bfmffg.github.io/octo-prism/**

## Highlights

- **Minimalist Dual-Pane Workspace** — Linear / Vercel / Raycast-inspired Zinc aesthetic with a collapsible `240px` sidebar, dark & light themes, and instant `English` / `简体中文` switching.
- **Three Core Search Dimensions** — Complete pure-frontend coverage for **Repositories**, **Issues & PRs**, and **Users**, powered directly by the official GitHub Search API.
- **Live Syntax-Highlighted Command Bar** — Edit GitHub search qualifiers in `font-mono` with real-time highlighting, force-refresh on Run / Enter, one-click Copy, Open on GitHub, and Save to Library.
- **Progressive Disclosure Filters** — Keep the top bar clean with a single row of high-frequency quick pills (`Language`, `Time Range`, `Unassigned`, `No Linked PR`), while advanced qualifiers stay neatly tucked inside a collapsible **More Filters** panel.
- **Customizable Curated Presets** — Ships with 3 general presets with dynamically computed relative dates (**Trending New Repos**, **Good First Issues**, **Active Developers**). Hover any preset to customize or hide it locally, and restore factory defaults in one click.
- **Interactive Topic & Label Chaining** — Click any repository `topic` or issue `label` on a result card to append it to your active query (deduplicated) and search immediately.
- **Zero-Backend Private Cloud Sync** — Sync your commands, bookmarks, folders, notes, and preset customizations across devices using your own **GitHub Secret Gist** (supports manual upload/restore and 5-second debounced auto-sync).
- **Local Backup & Cache-Safety Reminders** — One-click **Export Backup / Import Backup** for offline migration, plus a subtle periodic backup reminder once you accumulate local items.
- **Command Palette (`⌘K` / `Ctrl K`)** — Powered by `cmdk` with OS-adaptive shortcut hints to jump across presets, saved commands, theme, and language.

## Quick Start

1. **Ready Out of the Box** — Open [OctoPrism](https://bfmffg.github.io/octo-prism/) to immediately explore the 3 built-in curated presets (anonymous access supports `10 req/min`).
2. **Connect a GitHub Token (Optional)** — Open **Settings** and click **Create New Token** (or **Manage Existing Tokens**). A Fine-grained Token with default `Public repositories` read-only access boosts search limits to `30 req/min`; if you also want cross-device cloud sync, set `Account permissions → Gists` to `Read and write`.
3. **Build Your Personal Workbench** — Keep **Curated Presets** tidy by editing, hiding, or resetting defaults locally; save bespoke search workflows (such as bounty hunting or tech radar queries) into **Saved Commands** with custom folders; star repos, issues, or developers into **Bookmarks** with private notes and tags.
4. **Sync & Backup Across Devices** — Turn on **Auto-sync** in **Settings → Cloud Sync** to roam seamlessly via your private GitHub Gist, or use **Export Backup / Import Backup** anytime for offline archiving.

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

By default, all commands, bookmarks, notes, and preset customizations are stored locally in your browser's `localStorage`. Clearing browser site data or switching devices will reset local storage. We recommend enabling **Private Gist Cloud Sync** or periodically exporting a local backup file in Settings.
</details>

<details>
<summary><strong>Why does my sync Gist only show 10 lines on the Gist list page, or look empty inside?</strong></summary>

GitHub's Gist list page only previews the first 10 lines by default — click the filename to inspect the full content. Additionally, the 3 built-in factory presets are not duplicated into sync storage; concrete entries appear once you save custom commands, bookmark items, or customize presets.
</details>

<details>
<summary><strong>Are Private Gist sync and local backup files safe? Will they leak my Token?</strong></summary>

Yes, they are designed with privacy first. Both cloud sync payloads and exported local backup files **strictly exclude your GitHub Token and account info**. Cloud sync is stored exclusively in a **Secret Gist** visible only to your GitHub account and never listed on your public profile.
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

## License

Released under the [MIT License](./LICENSE).
