<div align="center">

# OctoPrism

**纯前端、零后端、隐私优先的 GitHub 可视化检索与个人收藏工作台。**
无需死记硬背搜索语法，点选条件即可精准筛选开源项目、议题与 PR 及活跃开发者。

[English](./README.md) | **简体中文**

[![License: MIT](https://img.shields.io/badge/License-MIT-zinc.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178c6.svg)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg)](https://tailwindcss.com)

**[在线体验](https://bfmffg.github.io/octo-prism/)** · [核心特性](#核心特性) · [界面预览](#界面预览) · [快速上手](#快速上手) · [常见问题](#常见问题) · [本地开发](#本地开发)

</div>

---

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/01-home-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/06-home-light.png" />
    <img alt="OctoPrism 工作台预览" src="./docs/screenshots/01-home-dark.png" width="880" />
  </picture>
  <br />
  <sub>主图已根据你的 GitHub 外观自动适配暗黑 / 亮色主题。</sub>
</div>

## 在线体验

打开浏览器即可直接使用（纯前端、零后端、无需安装）：

**https://bfmffg.github.io/octo-prism/**

## 核心特性

- **可视化条件检索（无需记忆语法）**：主搜索栏直接输入自然关键词，通过「+ 添加条件」点选生成可随时修改或移除的条件胶囊；进阶用户也可点击右侧 `</>` 展开高级语法栏，享受语法高亮、可视化条件与原生语法双向实时同步及一键复制。
- **聚焦三大维度 & 出厂预设**：完整覆盖 **开源项目（Repositories）**、**议题与 PR（Issues & PRs）**、**开发者（Users）** 三大维度；内置「热门新项目」「优质练手 Issue」「活跃开发者发现」三个精选预设（日期均动态计算），支持本地编辑、隐藏与一键恢复出厂默认。
- **个人资产管理**：「我的搜索方案」支持按分类文件夹沉淀高频检索并一键复用；「我的收藏夹」支持将感兴趣的仓库、Issue 与开发者分类归档，附加私人备注与自定义标签；点击搜索结果中的话题或标签还能直接追加筛选。
- **零后端架构 & 隐私安全**：浏览器直连官方 `api.github.com`，不经过任何第三方服务器；匿名模式开箱即用，可选配置的个人访问令牌（Fine-grained PAT）仅保存在当前浏览器本地。
- **免费私有云端同步 & 离线备份**：授权 `Gists` 读写权限后，支持手动上传/恢复或本地变更后 **5 秒防抖自动上传** 至你本人的 GitHub 私有 Gist；开启自动同步后，打开页面或切回标签页时还会自动拉取云端较新的数据（本地有未上传改动时不会覆盖），换设备登录可自动发现云端记录并一键恢复。同时提供本地「导出备份 / 导入备份」备份文件与定期备份提醒。**所有云端同步与备份文件均严格剔除个人令牌与账号凭证。**
- **极简交互体验**：默认暗黑主题，支持一键亮/暗切换、中英双语实时同步，以及 `Ctrl / ⌘ + K` 快捷切换面板。

## 界面预览

| 可视化筛选弹窗（+ 添加条件） | 高级语法双向同步（`</>`） |
| :---: | :---: |
| ![可视化筛选弹窗](./docs/screenshots/02-filter-popover.png) | ![高级语法双向同步](./docs/screenshots/03-query-mode.png) |
| 点选语言、Star 数、创建时间、开源协议与常用开关，零门槛组合精准条件。 | 点击 `</>` 随时展开或收起原生语法栏，与上方条件胶囊实时双向同步。 |

| 议题与 PR 检索（优质练手 Issue） | 个人收藏夹与备注管理 |
| :---: | :---: |
| ![议题与 PR 检索](./docs/screenshots/04-issues-tab.png) | ![个人收藏夹与备注](./docs/screenshots/05-bookmarks.png) |
| 一键筛选开放中、无人认领且未关联 PR 的新手友好 Issue，快速开启开源贡献。 | 支持自定义文件夹归档、私人备注与标签过滤，沉淀个人探索资产。 |

<details>
<summary><strong>展开对比暗黑 / 亮色双主题效果</strong></summary>

| 暗黑主题（默认） | 亮色主题（Light Mode） |
| :---: | :---: |
| ![暗黑主题](./docs/screenshots/01-home-dark.png) | ![亮色主题](./docs/screenshots/06-home-light.png) |

</details>

## 快速上手

1. **开箱即用**：直接打开 [OctoPrism](https://bfmffg.github.io/octo-prism/)，即可浏览 3 个内置精选场景（匿名模式下支持 `10 次/分钟` 搜索配额）。
2. **连接 GitHub 令牌（可选）**：打开左下角「设置」，点击「新建令牌」或「管理已有令牌」。使用默认 `Public repositories` 只读权限的 Fine-grained Token 即可将限流提升至 `30 次/分钟`；如需开启跨设备云同步，在 `Account permissions` 中将 `Gists` 设为 `Read and write`。
3. **打造个人工作台**：「精选预设场景」支持本地微调、隐藏与一键恢复默认；可将高频专属检索（如开源悬赏、技术选型雷达等）保存进「我的搜索方案」并按文件夹管理；在结果卡片上点击书签即可收入「我的收藏夹」并附加私人备注与自定义标签。
4. **跨设备同步与备份**：在「设置 → 云端同步」中开启自动同步，即可通过个人私有 Gist 免费漫游：本地改动在 5 秒后自动上传，云端有更新时会在打开页面或切回标签页时自动拉取（本地有未上传改动时不会覆盖）；也可随时使用「导出备份 / 导入备份」进行离线备份与迁移。

## MCP 服务（Agent 集成）

OctoPrism 在 [`mcp/`](./mcp/README.md) 目录下提供一个可选的本地 **stdio MCP 服务**。它直接通过 Node 内置 `fetch` 访问 `api.github.com`，无需任何后端，即可让 Cursor、Claude Desktop、Antigravity 等支持 MCP 的 AI 客户端检索 GitHub、读取清洗后的 README，并从你的私有同步 Gist（或本地备份文件）读取个人收藏夹与搜索方案。

```bash
pnpm -C mcp install
pnpm -C mcp build
```

在 MCP 客户端配置中加入：

```json
{
  "mcpServers": {
    "octoprism": {
      "command": "node",
      "args": ["<仓库绝对路径>/mcp/dist/index.js"],
      "env": {
        "GITHUB_TOKEN": "github_pat_xxx",
        "OCTOPRISM_ALLOW_WRITE": "false"
      }
    }
  }
}
```

`GITHUB_TOKEN` 可选（不配置也能以匿名方式检索 GitHub，`10 次/分钟`）；配置 `OCTOPRISM_BACKUP_PATH` 可改用网页端导出的本地备份文件作为数据源。只读工具：`search_github`、`get_repo`、`get_repo_readme`、`list_my_stars`、`list_bookmarks`、`search_bookmarks`、`list_saved_searches`、`run_saved_search`，以及 `octoprism://bookmarks`、`octoprism://saved-searches` 两个资源。写回工具 `add_bookmark`、`add_bookmarks`、`save_search`、`remove_bookmark`、`delete_saved_search`、`mark_saved_search_seen` 会把改动写回私有同步 Gist（或本地备份文件，采用原子写入并保留 `.bak` 备份），默认关闭，需显式设置 `OCTOPRISM_ALLOW_WRITE=true` 才启用。此外还提供工作流提示词（`evaluate_repo`、`radar_digest`、`stars_triage`、`search_to_bookmarks`）、结构化工具输出与基于 elicitation 的用户确认。完整工具表、环境变量与安全说明见 [`mcp/README.md`](./mcp/README.md)。

## 常见问题

<details>
<summary><strong>怎么查看之前创建的 Token？忘了怎么办？</strong></summary>

GitHub 出于安全机制，**仅在创建令牌时显示一次明文**，之后无法再次查看。如果遗忘，只需点击设置弹窗里的「管理已有令牌」（或访问 `github.com/settings/personal-access-tokens`），点进对应令牌点击 **Regenerate token（重新生成令牌）** 即可，原有权限会自动保留。
</details>

<details>
<summary><strong>修改或隐藏默认预设会影响其他用户吗？改错了怎么还原？</strong></summary>

完全不会。OctoPrism 是纯前端应用，所有修改与隐藏记录均按浏览器本地隔离，互不影响。一旦你修改或隐藏了任意默认预设，侧边栏「精选预设场景」标题右侧会自动出现「恢复默认」按钮，点击即可一键还原出厂的 3 个预设。
</details>

<details>
<summary><strong>数据存在哪里？清除浏览器缓存会丢失吗？</strong></summary>

默认情况下，所有搜索方案、收藏夹、备注与预设调整都仅保存在当前浏览器本地。清除浏览器站点数据或更换设备会导致本地数据重置。建议开启「私有 Gist 云端同步」，或在设置中定期导出本地备份文件妥善保管。
</details>

<details>
<summary><strong>为什么在 GitHub Gist 列表页看到同步文件只有 10 行，或者里面的列表是空的？</strong></summary>

GitHub Gist 列表页默认只预览文件的前 10 行，点击文件名进入详情页即可看到完整内容。另外，3 个出厂自带的默认预设不会重复写入云端，只有在你新增自定义搜索方案、收藏项目或修改预设后，同步文件里才会写入对应数据。
</details>

<details>
<summary><strong>私有 Gist 同步和本地备份安全吗？会泄露我的 Token 吗？</strong></summary>

非常安全。无论是云端同步还是本地导出的备份文件，都**严格剔除了你的 GitHub Token 与账号凭证**；同时云端同步使用的是仅你本人账号可见的 **私有 Gist（Secret Gist）**，不会出现在你的 GitHub 公开主页上。
</details>

## 技术栈

| 层级 | 技术选型 |
| --- | --- |
| 框架与构建 | Vite 8 + React 19 + TypeScript（纯 ESM） |
| 样式与组件 | Tailwind CSS v4 + shadcn/ui + Lucide Icons |
| 状态与本地持久化 | Zustand（`persist` 至 `localStorage`） |
| 数据请求与缓存 | TanStack Query（React Query） |
| 快捷命令面板 | `cmdk` |
| 国际化 | `i18next` + `react-i18next`（`zh-CN` & `en-US`） |

## 本地开发

### 环境要求

- **Node.js** `>= 20`（已在 **Node.js v24** 环境下验证）
- **pnpm** `>= 9`

```bash
# 1. 克隆仓库
git clone https://github.com/bfmffg/octo-prism.git
cd octo-prism

# 2. 安装依赖
pnpm install

# 3. 启动本地开发服务器
pnpm dev

# 类型检查与生产构建
pnpm typecheck
pnpm build
```

### 重新生成文档截图

项目内置了轻量 Playwright 自动化截图脚本（`scripts/capture-docs.mjs`），会自动拉起本地 Vite 服务、在无痕上下文中注入非敏感演示数据并重新生成 `docs/screenshots/` 下的全部 6 张高清截图：

```bash
pnpm capture:docs
```

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
