<div align="center">

# OctoPrism

**一个现代、克制、零后端的 GitHub 全能高级检索与收藏工作台。**

[English](./README.md) | **简体中文**

[![License: MIT](https://img.shields.io/badge/License-MIT-zinc.svg)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178c6.svg)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg)](https://tailwindcss.com)

**[在线体验](https://bfmffg.github.io/octo-prism/)** · [核心特性](#核心特性) · [快速上手](#快速上手) · [常见问题](#常见问题) · [本地运行](#本地运行)

</div>

---

<div align="center">
  <img src="./docs/preview.png" alt="OctoPrism 工作台预览" width="880" />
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
- **零后端免费云同步（私有 Gist）**：基于你自己的 **GitHub 私有 Gist** 实现多设备数据漫游，支持手动上传/恢复以及本地变更后 **5 秒防抖自动同步**。
- **防清缓存提醒与本地备份**：当积累一定数量的命令或收藏时，侧边栏设置图标提供低调的定期备份提醒，支持离线「导出备份 / 导入备份」一键迁移。
- **快捷命令面板（`⌘K` / `Ctrl K`）**：基于 `cmdk` 构建，按操作系统自动适配快捷键提示，快速跳转预设、已保存命令与主题/语言切换。

## 快速上手

1. **开箱即用**：直接打开 [OctoPrism](https://bfmffg.github.io/octo-prism/)，即可浏览 3 个内置精选场景（匿名模式下支持 `10 次/分钟` 搜索配额）。
2. **连接 GitHub 令牌（可选）**：打开左下角「设置」，点击「新建令牌」或「管理已有令牌」。使用默认 `Public repositories` 只读权限的 Fine-grained Token 即可将限流提升至 `30 次/分钟`；如需开启跨设备云同步，在 `Account permissions` 中将 `Gists` 设为 `Read and write`。
3. **打造个人工作台**：「精选预设场景」支持本地微调、隐藏与一键恢复默认；可将高频专属检索（如开源悬赏、技术选型雷达等）保存进「我的命令库」并按文件夹管理；在结果卡片上点击书签即可收入「我的收藏夹」并附加私人备注与自定义标签。
4. **跨设备同步与备份**：在「设置 → 云端同步」中开启自动同步，即可通过个人私有 Gist 免费漫游；也可随时使用「导出备份 / 导入备份」进行离线归档与迁移。

## 常见问题

<details>
<summary><strong>怎么查看之前创建的 Token？忘了怎么办？</strong></summary>

GitHub 出于安全机制，**仅在创建令牌时显示一次明文**，之后无法再次查看。如果遗忘，只需点击设置弹窗里的「管理已有令牌」（或访问 `github.com/settings/personal-access-tokens`），点进对应令牌点击 **Regenerate token（重新生成令牌）** 即可，原有权限会自动保留。
</details>

<details>
<summary><strong>修改或删除默认预设会影响其他用户吗？删错了怎么还原？</strong></summary>

完全不会。OctoPrism 是纯前端应用，所有修改与隐藏记录均按浏览器本地隔离，互不影响。一旦你修改或隐藏了任意默认预设，侧边栏「精选预设场景」标题右侧会自动出现一个低调的「恢复默认」按钮，点击即可一键还原出厂的 3 个预设。
</details>

<details>
<summary><strong>数据存在哪里？清除浏览器缓存会丢失吗？</strong></summary>

默认情况下，所有命令库、收藏夹、备注与预设调整都仅保存在当前浏览器的本地存储（`localStorage`）中。清除浏览器站点数据或更换设备会导致本地数据重置。建议开启「私有 Gist 云端同步」，或在设置中定期导出本地备份文件妥善保管。
</details>

<details>
<summary><strong>为什么在 GitHub Gist 列表页看到同步文件只有 10 行，或者里面的列表是空的？</strong></summary>

GitHub Gist 列表页默认只预览文件的前 10 行，点击文件名进入详情页即可看到完整内容。另外，3 个出厂自带的默认预设不会重复写入云端，只有在你新增自定义命令、收藏项目或修改预设后，同步文件里才会写入对应数据。
</details>

<details>
<summary><strong>私有 Gist 同步和本地备份安全吗？会泄露我的 Token 吗？</strong></summary>

非常安全。无论是云端同步还是本地导出的备份文件，都**严格剔除了你的 GitHub Token 与账号信息**；同时云端同步使用的是仅你本人账号可见的 **私有 Gist（Secret Gist）**，不会出现在你的 GitHub 公开主页上。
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

## 本地运行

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

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
