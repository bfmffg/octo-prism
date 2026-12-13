<div align="center">

# OctoPrism

**A minimalist, keyboard-first GitHub advanced search & bookmark workbench.**

**English** | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-zinc.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178c6.svg)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg)](https://tailwindcss.com)

**[Live Demo](https://bfmffg.github.io/octo-prism/)** · [Highlights](#highlights) · [Privacy & Security](#privacy--security) · [Getting Started](#getting-started)

</div>

---

<!-- Preview placeholder: replace with real dark/light screenshots after deployment -->
<div align="center">
  <img src="./docs/preview-placeholder.png" alt="OctoPrism Workbench Preview" width="880" />
  <p><sub><em>Preview placeholder — add a screenshot at <code>docs/preview-placeholder.png</code> once ready.</em></sub></p>
</div>

## Live Demo

Try OctoPrism directly in your browser (zero backend, zero installation):

**https://bfmffg.github.io/octo-prism/**

## Highlights

- **Minimalist Dual-Pane Workspace** — Linear / Vercel / Raycast-inspired Zinc aesthetic with a collapsible `240px` sidebar, dark & light themes, and instant `English` / `简体中文` switching.
- **Three Core Search Dimensions** — Complete pure-frontend coverage for **Repositories**, **Issues & PRs**, and **Users**, powered directly by the official GitHub Search API.
- **Live Syntax-Highlighted Command Bar** — Edit GitHub search qualifiers in `font-mono` with real-time highlighting, force-refresh on Run / Enter, one-click Copy, Open on GitHub, and Save to Library.
- **Progressive Disclosure Filters** — Keep the top bar clean with a single row of high-frequency quick pills (`Language`, `Time Range`, `Unassigned`, `No Linked PR`), while advanced qualifiers stay neatly tucked inside a collapsible **More Filters** panel.
- **Customizable Curated Presets** — Ships with 3 general presets with dynamically computed relative dates (**Trending New Repos**, **Good First Issues**, **Active Developers**). Hover any preset to customize or hide it locally, and restore factory defaults in one click.
- **Interactive Topic & Label Chaining** — Click any repository `topic` or issue `label` on a result card to append it to your active query (deduplicated) and search immediately.
- **Personal Knowledge Loop** — Organize **Saved Commands** and **Bookmarks** into custom folders, attach private notes & custom tags, filter by keyword, and perform **one-click local backup & migration**.
- **Command Palette (`⌘K` / `Ctrl K`)** — Powered by `cmdk` with OS-adaptive shortcut hints to jump across presets, saved commands, theme, and language.

## Privacy & Security

- **100% Pure Frontend, Zero Backend** — All requests go directly from your browser to `api.github.com`. No proxy, no tracking, no third-party servers.
- **Optional Read-Only Local Token** — Connect a GitHub Fine-grained Personal Access Token (public read-only, no write scopes needed) via a pre-filled 3-step guide to raise search rate limits from `10 req/min` to `30 req/min`. Your token is verified via `GET /user` and stored exclusively in your browser's `localStorage`.
- **Safe Backup Files** — Exported backup files include your saved commands, bookmarks, folders, notes, and preset customizations, while **strictly excluding your GitHub Token and account info**. Importing a backup never overwrites your currently connected token.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Vite 8 + React 19 + TypeScript (Pure ESM) |
| Styling & UI | Tailwind CSS v4 + shadcn/ui + Lucide Icons |
| State & Persistence | Zustand (`persist` to `localStorage`) |
| Data Fetching & Cache | TanStack Query (React Query) |
| Command Palette | `cmdk` |
| Internationalization | `i18next` + `react-i18next` (`en-US` & `zh-CN`) |

## Getting Started

### Prerequisites

- **Node.js** `>= 20` (verified on **Node.js v24**)
- **pnpm** `>= 9`

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/bfmffg/octo-prism.git
cd octo-prism

# 2. Install dependencies
pnpm install

# 3. Start the dev server
pnpm dev
```

### Build & Typecheck

```bash
pnpm typecheck
pnpm build
pnpm preview
```

## License

Released under the [MIT License](./LICENSE).
