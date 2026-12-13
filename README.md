<div align="center">

# OctoPrism

**A minimalist, keyboard-first GitHub advanced search & bookmark workbench.**

一个现代、克制、零后端的 **GitHub 全能高级检索与收藏工作台**。

[![License: MIT](https://img.shields.io/badge/License-MIT-zinc.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178c6.svg)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg)](https://tailwindcss.com)

[Live Demo](https://bfmffg.github.io/octo-prism/) · [中文简介](#中文简介) · [Getting Started](#getting-started)

</div>

---

<!-- Preview placeholder: replace with real dark/light screenshots after deployment -->
<div align="center">
  <img src="./docs/preview-placeholder.png" alt="OctoPrism Workbench Preview" width="880" />
  <p><sub><em>Preview placeholder — add a screenshot at <code>docs/preview-placeholder.png</code> once deployed.</em></sub></p>
</div>

## Live Demo

> **Live Demo:** https://bfmffg.github.io/octo-prism/

## Highlights

- **Minimalist Dual-Pane Workspace** — Linear / Vercel / Raycast-inspired Zinc aesthetic with a collapsible `240px` sidebar, dark & light themes, and full `en-US` / `zh-CN` i18n.
- **Live Syntax-Highlighted Command Bar** — Directly edit GitHub search qualifiers in `font-mono` with real-time highlighting, one-click Run, Copy, Open on GitHub, and Save to Library.
- **Progressive Disclosure Filters** — Keep the top bar clean with a single row of high-frequency pills (`Language`, `Time Range`, `Unassigned`, `No Linked PR`), while advanced qualifiers live inside a collapsible **More Filters** panel.
- **Dynamic Curated Presets** — 3 built-in general presets covering Repositories, Issues & PRs, and Users (Trending New Repos, Good First Issues, Active Developers) with dynamically computed relative dates.
- **Interactive Tag & Label Chaining** — Click any repository `topic` or issue `label` on a result card to append it to your active query (deduplicated) and search immediately.
- **Personal Knowledge Loop (Zero Backend)** — Organize **Saved Commands** and **Bookmarks** into custom folders, attach private notes & tags, filter by keyword, and export/import JSON backups (strictly excluding your GitHub Token).
- **Rate-Limit Aware & Local Token Support** — Tracks `x-ratelimit-remaining` / `x-ratelimit-reset` live in the sidebar, caches responses via TanStack Query, and supports a local read-only GitHub Personal Access Token (`localStorage` only) to lift rate limits from 10 to 30 req/min and unlock **Code Search**.
- **Command Palette (`⌘K` / `Ctrl K`)** — Powered by `cmdk` with OS-adaptive shortcut hints.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Vite 8 + React 19 + TypeScript (Pure ESM) |
| Styling & UI | Tailwind CSS v4 + shadcn/ui + Lucide Icons |
| State & Persistence | Zustand (`persist` to `localStorage`) |
| Data Fetching & Cache | TanStack Query (React Query) |
| Command Palette | `cmdk` |
| Internationalization | `i18next` + `react-i18next` (`zh-CN` & `en-US`) |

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

---

## 中文简介

**OctoPrism** 是一款纯前端、零后端的 **GitHub 高级检索与收藏工作台**，主打极简克制的交互体验：

- **渐进式可视化检索**：实时语法高亮命令栏 + 单行高频快捷胶囊 + 可折叠「更多筛选」面板，覆盖 `Repositories`、`Issues & PRs`、`Users` 与 `Code` 四大维度。
- **动态相对日期预设**：内置「热门新项目」「优质练手 Issue」「活跃开发者发现」3 个通用精选预设（覆盖 Repositories / Issues & PRs / Users），日期动态计算，开箱即用。
- **个人命令库与收藏夹**：支持自定义文件夹分类、命令编辑复用、收藏私人备注与自定义标签、关键词过滤，以及**不含 Token 的安全 JSON 导入/导出**。
- **限流感知与隐私安全**：本地只读 GitHub Token 仅保存在浏览器 `localStorage` 中，直连 `api.github.com`，无任何第三方服务端中转。

## License

Released under the [MIT License](./LICENSE).
