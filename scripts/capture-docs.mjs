import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'docs', 'screenshots');

const PORT = Number(process.env.CAPTURE_PORT || 4179);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const VIEWPORT = { width: 1440, height: 900 };
const DEVICE_SCALE_FACTOR = 2;

/**
 * Realistic, strictly non-sensitive mock collections injected into localStorage.
 * Contains zero tokens, credentials, or personal account data.
 */
function buildMockPersistedState() {
  const now = Date.now();
  return {
    state: {
      theme: 'dark',
      language: 'zh-CN',
      githubToken: '',
      githubUser: null,
      sidebarCollapsed: false,
      commandFolders: [
        { id: 'cf_demo_1', name: '技术选型', createdAt: now - 86400_000 * 5 },
        { id: 'cf_demo_2', name: '开源贡献', createdAt: now - 86400_000 * 3 },
      ],
      savedCommands: [
        {
          id: 'cmd_demo_1',
          title: '近 30 天 TypeScript 高星新项目',
          dimension: 'repositories',
          query: 'language:TypeScript stars:>500 archived:false',
          sort: 'stars',
          order: 'desc',
          folderId: 'cf_demo_1',
          createdAt: now - 86400_000 * 4,
        },
        {
          id: 'cmd_demo_2',
          title: '无人认领的新手友好 Issue',
          dimension: 'issues',
          query: 'is:issue is:open label:"good first issue" -linked:pr no:assignee',
          sort: 'created',
          order: 'desc',
          folderId: 'cf_demo_2',
          createdAt: now - 86400_000 * 2,
        },
      ],
      bookmarkFolders: [
        { id: 'bf_demo_1', name: '前端与 UI 灵感', createdAt: now - 86400_000 * 7 },
        { id: 'bf_demo_2', name: 'AI 工具链', createdAt: now - 86400_000 * 5 },
        { id: 'bf_demo_3', name: '待贡献 Issue', createdAt: now - 86400_000 * 2 },
      ],
      bookmarks: [
        {
          id: 'repo:shadcn-ui/ui',
          type: 'repo',
          title: 'shadcn-ui/ui',
          subtitle:
            'A set of beautifully-designed, accessible components and a code distribution platform. Works with your favorite frameworks. Open Source. Open Code.',
          url: 'https://github.com/shadcn-ui/ui',
          avatarUrl: 'https://github.com/shadcn-ui.png?size=64',
          language: 'TypeScript',
          stars: 86400,
          folderId: 'bf_demo_1',
          note: '极简组件设计与可访问性实现非常值得参考，重点关注 Popover 与 Command Palette 交互细节。',
          tags: ['设计系统', 'React', '组件库'],
          savedAt: now - 86400_000 * 6,
        },
        {
          id: 'repo:astral-sh/uv',
          type: 'repo',
          title: 'astral-sh/uv',
          subtitle: 'An extremely fast Python package and project manager, written in Rust.',
          url: 'https://github.com/astral-sh/uv',
          avatarUrl: 'https://github.com/astral-sh.png?size=64',
          language: 'Rust',
          stars: 52300,
          folderId: 'bf_demo_2',
          note: 'CLI 性能与输出体验标杆，适合用来替代传统 pip/venv 搭建 AI 脚本环境。',
          tags: ['Rust', 'CLI', '工具链'],
          savedAt: now - 86400_000 * 3,
        },
        {
          id: 'repo:vitejs/vite',
          type: 'repo',
          title: 'vitejs/vite',
          subtitle: 'Next generation frontend tooling. It is fast!',
          url: 'https://github.com/vitejs/vite',
          avatarUrl: 'https://github.com/vitejs.png?size=64',
          language: 'TypeScript',
          stars: 72100,
          folderId: 'bf_demo_3',
          note: '关注 Rolldown 集成进展与插件钩子兼容性，下周准备挑一个文档或边界 case Issue 提 PR。',
          tags: ['构建工具', '待跟进'],
          savedAt: now - 86400_000,
        },
      ],
      hiddenPresetIds: [],
      presetOverrides: {},
      lastBackupAt: now,
      syncGistId: null,
      autoSyncEnabled: false,
      lastSyncedAt: null,
    },
    version: 0,
  };
}

async function waitForServer(url, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for dev server at ${url}`);
}

function startViteServer() {
  const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(
    process.execPath,
    [viteBin, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'],
    {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, BROWSER: 'none' },
    },
  );

  child.stderr.on('data', (chunk) => {
    const text = chunk.toString();
    if (text.trim()) process.stderr.write(`[vite] ${text}`);
  });

  return child;
}

async function launchBrowser() {
  const attempts = [
    { label: 'Google Chrome', options: { headless: true, channel: 'chrome' } },
    { label: 'Microsoft Edge', options: { headless: true, channel: 'msedge' } },
    { label: 'Bundled Chromium', options: { headless: true } },
  ];

  let lastErr;
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch(attempt.options);
      console.log(`Launched browser via ${attempt.label}`);
      return browser;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function waitForImagesAndFonts(page) {
  await page.evaluate(async () => {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    const imgs = Array.from(document.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          const timer = setTimeout(resolve, 4000);
          img.addEventListener(
            'load',
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
          img.addEventListener(
            'error',
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
        });
      }),
    );
  });
}

async function waitForSearchResultsReady(page) {
  // Wait for result count meta text ("找到 ... 条结果") to appear
  await page.getByText(/找到 .+ 条结果/).waitFor({ state: 'visible', timeout: 25_000 });

  // Ensure loading skeletons & spinners are gone and the results list is at full opacity
  await page.waitForFunction(
    () => {
      const hasPulse = document.querySelector('.animate-pulse');
      const hasSpin = document.querySelector('.animate-spin');
      const hasDimmedList = document.querySelector('main .divide-y.opacity-70');
      return !hasPulse && !hasSpin && !hasDimmedList;
    },
    { timeout: 20_000 },
  );

  await waitForImagesAndFonts(page);
  await page.waitForTimeout(350);
}

async function saveShot(page, filename) {
  const targetPath = path.join(OUTPUT_DIR, filename);
  await page.screenshot({ path: targetPath, type: 'png' });
  console.log(`Saved ${path.relative(ROOT_DIR, targetPath)}`);
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  console.log(`Starting local Vite server on ${BASE_URL}...`);
  const server = startViteServer();

  let browser;
  try {
    await waitForServer(BASE_URL);
    console.log('Vite server is ready.');

    browser = await launchBrowser();
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: DEVICE_SCALE_FACTOR,
      locale: 'zh-CN',
      colorScheme: 'dark',
    });

    const mockState = buildMockPersistedState();
    await context.addInitScript((serialized) => {
      window.localStorage.clear();
      window.localStorage.setItem('octoprism-workbench-v1', serialized);
    }, JSON.stringify(mockState));

    const page = await context.newPage();

    // 1. Default homepage (dark mode, zh-CN, "热门新项目" preset + chips + results)
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await waitForSearchResultsReady(page);
    await saveShot(page, '01-home-dark.png');

    // 2. Click "+ 添加条件" to open the visual filter popover
    const addFilterBtn = page.getByRole('button', { name: '添加条件' });
    await addFilterBtn.click();
    await page.getByText('选择筛选条件').waitFor({ state: 'visible', timeout: 5_000 });
    await page.mouse.move(720, 450);
    await page.waitForTimeout(250);
    await saveShot(page, '02-filter-popover.png');

    // Close popover before next shot
    await page.keyboard.press('Escape');
    await page.getByText('选择筛选条件').waitFor({ state: 'hidden', timeout: 5_000 });
    await page.waitForTimeout(150);

    // 3. Click "</>" on the right of search bar to expand the advanced syntax preview bar
    const syntaxToggleBtn = page.locator('button[aria-expanded]').first();
    await syntaxToggleBtn.click();
    await page.getByText('高级语法').waitFor({ state: 'visible', timeout: 5_000 });
    await page.mouse.move(720, 450);
    await page.waitForTimeout(250);
    await saveShot(page, '03-query-mode.png');

    // Collapse syntax bar so subsequent views stay clean
    await syntaxToggleBtn.click();
    await page.getByText('高级语法').waitFor({ state: 'hidden', timeout: 5_000 });

    // 4. Switch to "议题与 PR" dimension via "优质练手 Issue" preset (single API call)
    await page.getByRole('button', { name: '优质练手 Issue' }).click();
    await page.mouse.move(720, 450);
    await waitForSearchResultsReady(page);
    await saveShot(page, '04-issues-tab.png');

    // 5. Open "我的收藏夹" view with realistic mock bookmarks (no real token/account)
    await page.getByRole('button', { name: /我的收藏夹/ }).click();
    await page.getByRole('heading', { name: '我的收藏夹' }).waitFor({
      state: 'visible',
      timeout: 5_000,
    });
    await page.mouse.move(720, 450);
    await waitForImagesAndFonts(page);
    await page.waitForTimeout(250);
    await saveShot(page, '05-bookmarks.png');

    // 6. Return to "热门新项目" homepage and switch to Light Mode
    await page.getByRole('button', { name: '热门新项目' }).click();
    await waitForSearchResultsReady(page);

    // Click the theme toggle button in the sidebar footer (first icon button in bottom controls)
    const themeToggleBtn = page
      .locator('aside > div:last-child button')
      .filter({ has: page.locator('svg.lucide-sun') })
      .first();
    await themeToggleBtn.click();

    await page.waitForFunction(
      () => !document.documentElement.classList.contains('dark'),
      { timeout: 5_000 },
    );
    // Move mouse away so no tooltip hovers over the sidebar button
    await page.mouse.move(720, 450);
    await waitForImagesAndFonts(page);
    await page.waitForTimeout(350);
    await saveShot(page, '06-home-light.png');

    await context.close();
    console.log('All 6 documentation screenshots captured successfully.');
  } finally {
    if (browser) {
      await browser.close();
    }
    if (!server.killed) {
      server.kill();
    }
  }
}

main().catch((err) => {
  console.error('Screenshot capture failed:', err);
  process.exitCode = 1;
});
