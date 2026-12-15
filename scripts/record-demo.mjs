import { spawn, spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'docs', 'videos');
const WEBM_OUTPUT = path.join(OUTPUT_DIR, 'octoprism-demo.webm');
const MP4_OUTPUT = path.join(OUTPUT_DIR, 'octoprism-demo.mp4');

const PORT = Number(process.env.DEMO_PORT || 4181);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const VIEWPORT = { width: 1440, height: 900 };

/**
 * Strictly non-sensitive demo data injected into an incognito localStorage context.
 * Contains zero real tokens, API keys, or personal account info.
 */
function buildDemoPersistedState() {
  const now = Date.now();
  return {
    state: {
      theme: 'dark',
      language: 'zh-CN',
      githubToken: '',
      githubUser: null,
      sidebarCollapsed: false,
      aiBaseUrl: '',
      aiModel: '',
      aiRememberKey: false,
      aiApiKey: '',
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
            'A set of beautifully-designed, accessible components and a code distribution platform. Works with your favorite frameworks.',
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
          note: 'CLI 性能与输出体验标杆，适合用来替代传统 pip/venv 搭建脚本环境。',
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
          note: '关注 Rolldown 集成进展与插件钩子兼容性，准备挑一个文档或边界 case Issue 提 PR。',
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

/**
 * Injected into the browser page to render a subtle virtual cursor dot
 * with a lightweight click ripple effect for screen recordings.
 */
function injectVirtualCursor() {
  const init = () => {
    if (document.getElementById('__octoprism-demo-cursor')) return;

    const style = document.createElement('style');
    style.textContent = `
      #__octoprism-demo-cursor {
        position: fixed;
        top: -40px;
        left: -40px;
        width: 14px;
        height: 14px;
        border-radius: 9999px;
        background: rgba(250, 250, 250, 0.94);
        border: 2px solid rgba(15, 23, 42, 0.88);
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
        pointer-events: none;
        z-index: 2147483647;
        transform: translate(-50%, -50%) scale(1);
        transition: transform 90ms ease-out, opacity 180ms ease;
      }
      #__octoprism-demo-cursor.is-pressed {
        transform: translate(-50%, -50%) scale(0.78);
      }
      .__octoprism-demo-ripple {
        position: fixed;
        width: 14px;
        height: 14px;
        border-radius: 9999px;
        border: 2px solid rgba(250, 250, 250, 0.78);
        box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.28);
        pointer-events: none;
        z-index: 2147483646;
        transform: translate(-50%, -50%) scale(1);
        animation: __octoprism-ripple 380ms ease-out forwards;
      }
      @keyframes __octoprism-ripple {
        0% {
          opacity: 0.85;
          transform: translate(-50%, -50%) scale(1);
        }
        100% {
          opacity: 0;
          transform: translate(-50%, -50%) scale(3.1);
        }
      }
    `;
    document.head.appendChild(style);

    const cursor = document.createElement('div');
    cursor.id = '__octoprism-demo-cursor';
    document.body.appendChild(cursor);

    window.addEventListener(
      'mousemove',
      (e) => {
        cursor.style.left = `${e.clientX}px`;
        cursor.style.top = `${e.clientY}px`;
      },
      { passive: true },
    );

    window.addEventListener(
      'mousedown',
      (e) => {
        cursor.classList.add('is-pressed');
        const ripple = document.createElement('div');
        ripple.className = '__octoprism-demo-ripple';
        ripple.style.left = `${e.clientX}px`;
        ripple.style.top = `${e.clientY}px`;
        document.body.appendChild(ripple);
        ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
      },
      { passive: true },
    );

    window.addEventListener(
      'mouseup',
      () => {
        cursor.classList.remove('is-pressed');
      },
      { passive: true },
    );
  };

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
}

async function waitForServer(url, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server starting up
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Vite server at ${url}`);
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
  await page.getByText(/找到 .+ 条结果/).waitFor({ state: 'visible', timeout: 25_000 });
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
}

async function smoothClick(page, locator, { steps = 18, pauseAfter = 0 } = {}) {
  await locator.waitFor({ state: 'visible', timeout: 10_000 });
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Target element has no bounding box');
  }
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y, { steps });
  await page.waitForTimeout(140);
  await page.mouse.click(x, y);
  if (pauseAfter > 0) {
    await page.waitForTimeout(pauseAfter);
  }
}

async function smoothType(page, locator, text, { delay = 70, pauseAfter = 0 } = {}) {
  await smoothClick(page, locator, { steps: 18, pauseAfter: 180 });
  await page.keyboard.type(text, { delay });
  if (pauseAfter > 0) {
    await page.waitForTimeout(pauseAfter);
  }
}

function tryConvertToMp4(webmPath, mp4Path) {
  const probe = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  if (probe.error || probe.status !== 0) {
    console.log(
      'ffmpeg not detected. Kept .webm output. Convert manually anytime with:\n' +
        `  ffmpeg -y -i "${path.relative(ROOT_DIR, webmPath)}" -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -movflags +faststart "${path.relative(ROOT_DIR, mp4Path)}"`,
    );
    return false;
  }

  console.log('ffmpeg detected. Converting .webm to high-quality .mp4...');
  const convert = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      webmPath,
      '-c:v',
      'libx264',
      '-crf',
      '18',
      '-preset',
      'slow',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      mp4Path,
    ],
    { stdio: 'inherit' },
  );

  if (convert.status === 0) {
    console.log(`Saved ${path.relative(ROOT_DIR, mp4Path)}`);
    return true;
  }
  console.warn('ffmpeg conversion failed; keeping .webm output.');
  return false;
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const tmpVideoDir = await mkdtemp(path.join(os.tmpdir(), 'octoprism-demo-'));

  console.log(`Starting local Vite server on ${BASE_URL}...`);
  const server = startViteServer();

  let browser;
  let recordedVideoPath = null;
  const startedAt = Date.now();

  try {
    await waitForServer(BASE_URL);
    console.log('Vite server is ready.');

    browser = await launchBrowser();
    const context = await browser.newContext({
      viewport: VIEWPORT,
      locale: 'zh-CN',
      colorScheme: 'dark',
      recordVideo: {
        dir: tmpVideoDir,
        size: VIEWPORT,
      },
    });

    const demoState = buildDemoPersistedState();
    await context.addInitScript((serialized) => {
      window.localStorage.clear();
      window.localStorage.setItem('octoprism-workbench-v1', serialized);
    }, JSON.stringify(demoState));
    await context.addInitScript(injectVirtualCursor);

    const page = await context.newPage();
    const video = page.video();

    // -------------------------------------------------------------------------
    // Scene 1: Opening — Dark Mode Homepage ("热门新项目" + visual chips + results)
    // -------------------------------------------------------------------------
    console.log('[1/6] Opening dark mode homepage...');
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await waitForSearchResultsReady(page);
    await page.mouse.move(760, 420, { steps: 12 });
    await page.waitForTimeout(1500);

    // -------------------------------------------------------------------------
    // Scene 2: Visual Filter Popover ("+ 添加条件" -> "语言" -> "TypeScript")
    // -------------------------------------------------------------------------
    console.log('[2/6] Demonstrating visual filter popover...');
    await smoothClick(page, page.getByRole('button', { name: '添加条件' }), {
      pauseAfter: 1000,
    });
    await page.getByText('选择筛选条件').waitFor({ state: 'visible', timeout: 5_000 });

    await smoothClick(page, page.getByRole('button', { name: '语言' }), {
      pauseAfter: 800,
    });
    await smoothClick(page, page.getByRole('button', { name: 'TypeScript', exact: true }), {
      pauseAfter: 200,
    });
    await waitForSearchResultsReady(page);
    await page.mouse.move(820, 440, { steps: 14 });
    await page.waitForTimeout(1300);

    // -------------------------------------------------------------------------
    // Scene 3: Bidirectional Advanced Syntax Bar ("</>")
    // -------------------------------------------------------------------------
    console.log('[3/6] Toggling bidirectional advanced syntax bar...');
    const syntaxToggleBtn = page
      .locator('button[aria-expanded]')
      .filter({ hasNot: page.locator('svg.lucide-sparkles') })
      .first();
    await smoothClick(page, syntaxToggleBtn, { pauseAfter: 1400 });
    await page.getByText('高级语法').waitFor({ state: 'visible', timeout: 5_000 });
    await smoothClick(page, syntaxToggleBtn, { pauseAfter: 700 });

    // -------------------------------------------------------------------------
    // Scene 4: Multi-Dimension Search — Issues & PRs ("优质练手 Issue")
    // -------------------------------------------------------------------------
    console.log('[4/6] Switching to Issues & PRs preset...');
    await smoothClick(page, page.getByRole('button', { name: '优质练手 Issue' }), {
      pauseAfter: 200,
    });
    await waitForSearchResultsReady(page);
    await page.mouse.move(780, 460, { steps: 14 });
    await page.waitForTimeout(1500);

    // -------------------------------------------------------------------------
    // Scene 5: Bookmarking with Folder & Private Note -> "我的收藏夹"
    // -------------------------------------------------------------------------
    console.log('[5/6] Bookmarking a repository and inspecting My Bookmarks...');
    await smoothClick(page, page.getByRole('button', { name: '热门新项目' }), {
      pauseAfter: 200,
    });
    await waitForSearchResultsReady(page);
    await page.waitForTimeout(600);

    const firstBookmarkBtn = page.locator('article button[title="收藏"]').first();
    await smoothClick(page, firstBookmarkBtn, { pauseAfter: 800 });
    await page.getByText('收藏归类').waitFor({ state: 'visible', timeout: 5_000 });

    // Assign to folder "AI 工具链" and type a short private note
    await smoothClick(page, page.getByRole('button', { name: 'AI 工具链' }), {
      pauseAfter: 600,
    });
    const noteInput = page.locator('input[placeholder*="备注"]');
    await smoothType(page, noteInput, '值得持续关注的高潜力开源项目', {
      delay: 70,
      pauseAfter: 900,
    });

    // Close bookmark popover before navigating to "我的收藏夹"
    await page.keyboard.press('Escape');
    await page.getByText('收藏归类').waitFor({ state: 'hidden', timeout: 5_000 });
    await page.waitForTimeout(250);

    // Navigate to "我的收藏夹"
    await smoothClick(page, page.getByRole('button', { name: /我的收藏夹/ }), {
      pauseAfter: 300,
    });
    await page.getByRole('heading', { name: '我的收藏夹' }).waitFor({
      state: 'visible',
      timeout: 5_000,
    });
    await waitForImagesAndFonts(page);
    await page.mouse.move(820, 420, { steps: 14 });
    await page.waitForTimeout(1500);

    // -------------------------------------------------------------------------
    // Scene 6: Tabbed Settings Modal & Light Mode Finale
    // -------------------------------------------------------------------------
    console.log('[6/6] Walking through Settings tabs and Light Mode finale...');
    await smoothClick(page, page.getByRole('button', { name: '设置' }), {
      pauseAfter: 1000,
    });
    await page.getByRole('heading', { name: '工作台设置' }).waitFor({
      state: 'visible',
      timeout: 5_000,
    });

    // Switch through all 3 tabs to showcase fixed-size zero-jump layout
    await smoothClick(page, page.getByRole('tab', { name: 'GitHub 与同步' }), {
      pauseAfter: 1100,
    });
    await smoothClick(page, page.getByRole('tab', { name: 'AI 助手' }), {
      pauseAfter: 1100,
    });
    await smoothClick(page, page.getByRole('tab', { name: '常规' }), {
      pauseAfter: 600,
    });

    // Switch to Light Mode right inside Settings
    await smoothClick(page, page.getByRole('button', { name: '亮色模式' }), {
      pauseAfter: 900,
    });
    await page.waitForFunction(
      () => !document.documentElement.classList.contains('dark'),
      { timeout: 5_000 },
    );

    // Close Settings and return to Light Mode homepage
    await page.keyboard.press('Escape');
    await page.getByRole('heading', { name: '工作台设置' }).waitFor({
      state: 'hidden',
      timeout: 5_000,
    });
    await page.waitForTimeout(300);

    await smoothClick(page, page.getByRole('button', { name: '热门新项目' }), {
      pauseAfter: 200,
    });
    await waitForSearchResultsReady(page);
    await page.mouse.move(760, 440, { steps: 16 });
    await page.waitForTimeout(1500);

    // Finalize video recording by closing context cleanly
    await context.close();
    recordedVideoPath = await video.path();

    await rm(WEBM_OUTPUT, { force: true });
    await copyFile(recordedVideoPath, WEBM_OUTPUT);

    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
    console.log(`Saved ${path.relative(ROOT_DIR, WEBM_OUTPUT)} (~${elapsedSec}s total)`);

    tryConvertToMp4(WEBM_OUTPUT, MP4_OUTPUT);
  } finally {
    if (browser) {
      await browser.close();
    }
    if (!server.killed) {
      server.kill();
    }
    try {
      await rm(tmpVideoDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
    } catch {
      // Ignore Windows file-lock races on temp video cleanup
    }
  }
}

main().catch((err) => {
  console.error('Demo recording failed:', err);
  process.exitCode = 1;
});
