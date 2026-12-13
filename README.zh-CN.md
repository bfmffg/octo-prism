<div align="center">

# OctoPrism

**一个现代、克制、零后端的 GitHub 全能高级检索与收藏工作台。**

[English](./README.md) | **简体中文**

[![License: MIT](https://img.shields.io/badge/License-MIT-zinc.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178c6.svg)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg)](https://tailwindcss.com)

**[在线体验](https://bfmffg.github.io/octo-prism/)** · [核心特性](#核心特性) · [隐私与安全](#隐私与安全) · [本地运行](#本地运行)

</div>

---

<!-- 截图展示位：上线后可将实际暗色/亮色工作台截图保存至 docs/preview-placeholder.png -->
<div align="center">
  <img src="./docs/preview-placeholder.png" alt="OctoPrism 工作台预览" width="880" />
  <p><sub><em>预览图占位 — 后续将工作台截图放入 <code>docs/preview-placeholder.png</code> 即可展示。</em></sub></p>
</div>

## 在线体验

打开浏览器即可直接使用（纯前端零后端，无需安装）：

**https://bfmffg.github.io/octo-prism/**

## 核心特性

- **极简双栏美学**：参考 Linear / Vercel / Raycast 的克制 Zinc 视觉体系，`240px` 可折叠左侧边栏，默认暗黑主题，支持一键亮/暗切换与中英双语实时切换。
- **三大核心检索维度**：完整覆盖 **Repositories**、**Issues & PRs** 与 **Users** 三大维度，纯前端直连 GitHub Search API 形成完整闭环。
- **实时语法高亮命令栏**：等宽字体 `font-mono` 实时高亮检索语法，可直接编辑，支持同条件强制刷新、一键复制、在 GitHub 打开与保存到命令库。
- **渐进式筛选体验**：命令栏下方仅展示 1 行紧凑高频筛选胶囊（语言、时间范围、无人认领、未关联 PR 等），更多高级参数收纳进可折叠的「更多筛选」面板，告别拥挤表单。
- **可自定义的精选预设场景**：内置 3 个通用精选预设（**热门新项目**、**优质练手 Issue**、**活跃开发者发现**），所有日期参数均动态计算；悬浮可本地编辑或隐藏，随时一键恢复出厂默认。
- **标签联动探索**：点击搜索结果卡片上的仓库 `Topic` 或 Issue `Label`，自动去重追加到当前命令栏并立即触发检索。
- **个人命令库与收藏夹闭环**：支持自定义文件夹分类、命令编辑与一键回放、为收藏条目添加私人备注与自定义标签、关键词过滤，以及**本地数据一键备份与迁移**。
- **快捷命令面板（`⌘K` / `Ctrl K`）**：基于 `cmdk` 构建，按操作系统自动适配快捷键提示，快速跳转预设、已保存命令与主题/语言切换。

## 隐私与安全

- **100% 纯前端、零后端**：所有检索请求均由你的浏览器直连 `api.github.com`，无中转服务器、无埋点追踪。
- **可选本地只读 Token**：设置弹窗提供预填参数的 3 步轻引导，填入公开仓库只读 Fine-grained Token 即可将搜索限流从 `10 次/分钟` 提升至 `30 次/分钟`。保存前自动通过 `GET /user` 校验有效性，仅保存在本地浏览器 `localStorage` 中。
- **安全的备份与迁移**：导出的备份文件包含你的命令库、收藏夹、文件夹、私人备注与预设修改，**默认严格排除 GitHub Token 与账号信息**；导入备份文件时也绝不会覆盖当前已连接的 Token。

## 技术栈

| 层级 | 技术选型 |
| --- | --- |
| 框架与构建 | Vite 8 + React 19 + TypeScript（纯 ESM） |
| 样式与组件 | Tailwind CSS v4 + shadcn/ui + Lucide Icons |
| 状态与本地持久化 | Zustand（`persist` 至 `localStorage`） |
| 数据请求与缓存 | TanStack Query（React Query） |
| 快捷命令面板 | `cmdk` |
| 国际化 | `i18next` + `react-i18next`（`zh-CN` & `en-US`） |

## 本地运行

### 环境要求

- **Node.js** `>= 20`（已在 **Node.js v24** 环境下验证）
- **pnpm** `>= 9`

### 启动步骤

```bash
# 1. 克隆仓库
git clone https://github.com/bfmffg/octo-prism.git
cd octo-prism

# 2. 安装依赖
pnpm install

# 3. 启动本地开发服务器
pnpm dev
```

### 类型检查与生产构建

```bash
pnpm typecheck
pnpm build
pnpm preview
```

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
