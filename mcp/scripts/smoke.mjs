/**
 * End-to-end smoke test for the OctoPrism MCP server (spawns dist/index.js over stdio).
 * GitHub API calls are intercepted by scripts/mock-github.mjs via NODE_OPTIONS.
 *
 * Usage: pnpm smoke            (offline checks only)
 *        pnpm smoke --network  (also calls live GitHub API tools)
 */
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const withNetwork = process.argv.includes('--network');
const serverEntry = resolve('dist/index.js');
const mockImport = pathToFileURL(resolve('scripts/mock-github.mjs')).href;
const TEST_TOKEN = 'ghp_test_secret_should_never_leak';

const fixture = {
  schemaVersion: 1,
  version: 1,
  exportedAt: '2026-12-19T00:00:00.000Z',
  commandFolders: [{ id: 'cf1', name: 'AI', createdAt: 1 }],
  savedCommands: [
    {
      id: 'cmd_with_baseline',
      title: 'Popular TS CLI',
      dimension: 'repositories',
      query: 'language:typescript stars:>10000',
      sort: 'stars',
      order: 'desc',
      folderId: 'cf1',
      createdAt: 1,
      lastSeenIds: ['repo:1', 'repo:2'],
      lastCheckedAt: 2,
      lastNewCount: 0,
    },
    {
      id: 'cmd_no_baseline',
      title: 'Fresh Go tools',
      dimension: 'repositories',
      query: 'language:go stars:>5000',
      sort: 'stars',
      order: 'desc',
      folderId: null,
      createdAt: 3,
    },
  ],
  bookmarkFolders: [{ id: 'bf1', name: 'Agent 工具', createdAt: 1 }],
  bookmarks: [
    {
      id: 'bm1',
      type: 'repo',
      title: 'modelcontextprotocol/typescript-sdk',
      subtitle: 'Official TypeScript SDK for MCP',
      url: 'https://github.com/modelcontextprotocol/typescript-sdk',
      language: 'TypeScript',
      stars: 9000,
      folderId: 'bf1',
      note: 'MCP 服务端开发首选',
      tags: ['mcp', 'sdk'],
      savedAt: 200,
    },
    {
      id: 'bm2',
      type: 'repo',
      title: 'oven-sh/bun',
      subtitle: 'Incredibly fast JavaScript runtime',
      url: 'https://github.com/oven-sh/bun',
      language: 'Zig',
      stars: 80000,
      folderId: null,
      note: '',
      tags: ['runtime'],
      savedAt: 100,
    },
  ],
  hiddenPresetIds: [],
  presetOverrides: {},
};

const tempDir = await mkdtemp(join(tmpdir(), 'octoprism-mcp-smoke-'));
const backupPath = join(tempDir, 'octoprism-backup.json');
const gistFile = join(tempDir, 'gist-content.json');
const logFile = join(tempDir, 'mock.log');
const backupBakPath = `${backupPath}.bak`;

await writeFile(backupPath, JSON.stringify(fixture, null, 2), 'utf-8');
await writeFile(gistFile, JSON.stringify(fixture, null, 2), 'utf-8');
await writeFile(logFile, '', 'utf-8');

function parseResult(result) {
  assert.ok(result.content?.[0]?.text, 'tool result should contain text content');
  return JSON.parse(result.content[0].text);
}

async function connect(env) {
  const client = new Client({ name: 'octoprism-mcp-smoke', version: '0.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverEntry],
    env: {
      OCTOPRISM_BACKUP_PATH: backupPath,
      NODE_OPTIONS: `--import ${mockImport}`,
      MOCK_LOG_FILE: logFile,
      ...env,
    },
    stderr: 'pipe',
  });
  await client.connect(transport);
  return { client, transport };
}

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, 'utf-8'));
}

async function readLog() {
  return readFile(logFile, 'utf-8');
}

try {
  // -------------------------------------------------------------------------
  // 1. Read-only tools & resources (local backup fixture)
  // -------------------------------------------------------------------------
  const { client } = await connect({ GITHUB_TOKEN: '' });
  try {
    const { tools } = await client.listTools();
    const toolNames = tools.map((tool) => tool.name).sort();
    assert.deepEqual(toolNames, [
      'add_bookmark',
      'get_repo_readme',
      'list_bookmarks',
      'list_my_stars',
      'list_saved_searches',
      'run_saved_search',
      'save_search',
      'search_bookmarks',
      'search_github',
    ]);
    console.log('[ok] tools/list:', toolNames.join(', '));

    const { resources } = await client.listResources();
    const resourceUris = resources.map((resource) => resource.uri).sort();
    assert.deepEqual(resourceUris, ['octoprism://bookmarks', 'octoprism://saved-searches']);
    console.log('[ok] resources/list:', resourceUris.join(', '));

    const listed = parseResult(await client.callTool({ name: 'list_bookmarks', arguments: {} }));
    assert.equal(listed.source.kind, 'local');
    assert.equal(listed.total, 2);
    assert.equal(listed.bookmarks[0].id, 'bm1');
    assert.equal(listed.bookmarks[0].folderName, 'Agent 工具');
    assert.equal(listed.folders[0].count, 1);

    const filtered = parseResult(
      await client.callTool({
        name: 'list_bookmarks',
        arguments: { folder: 'Agent 工具', tag: 'mcp' },
      }),
    );
    assert.equal(filtered.total, 1);
    assert.equal(filtered.bookmarks[0].id, 'bm1');

    const searched = parseResult(
      await client.callTool({ name: 'search_bookmarks', arguments: { keyword: 'zig runtime' } }),
    );
    assert.equal(searched.total, 1);
    assert.equal(searched.bookmarks[0].id, 'bm2');

    const badFolder = await client.callTool({
      name: 'list_bookmarks',
      arguments: { folder: 'does-not-exist' },
    });
    assert.equal(badFolder.isError, true);
    assert.match(parseResult(badFolder).error, /Agent 工具/);
    console.log('[ok] list_bookmarks / search_bookmarks: filters and helpful errors');

    const commands = parseResult(
      await client.callTool({ name: 'list_saved_searches', arguments: {} }),
    );
    assert.equal(commands.total, 2);
    assert.equal(commands.savedSearches[0].folderName, 'AI');
    assert.equal(commands.savedSearches[0].lastSeenCount, 2);

    const bookmarksRes = await client.readResource({ uri: 'octoprism://bookmarks' });
    assert.equal(JSON.parse(bookmarksRes.contents[0].text).bookmarks.length, 2);
    const searchesRes = await client.readResource({ uri: 'octoprism://saved-searches' });
    assert.equal(JSON.parse(searchesRes.contents[0].text).savedSearches.length, 2);
    console.log('[ok] resources read: octoprism://bookmarks, octoprism://saved-searches');

    const starsNoToken = await client.callTool({ name: 'list_my_stars', arguments: {} });
    assert.equal(starsNoToken.isError, true);
    assert.match(parseResult(starsNoToken).error, /GITHUB_TOKEN/);

    const badRepo = await client.callTool({
      name: 'get_repo_readme',
      arguments: { repo: 'not a repo' },
    });
    assert.equal(badRepo.isError, true);
    console.log('[ok] error handling: list_my_stars without token, invalid repo name');

    // get_repo_readme via mocked GitHub API
    const readme = await client.callTool({
      name: 'get_repo_readme',
      arguments: { repo: 'https://github.com/acme/demo', max_chars: 500 },
    });
    assert.notEqual(readme.isError, true);
    const readmeText = readme.content[0].text;
    assert.match(readmeText, /<repo_readme repo="acme\/demo" untrusted="true">/);
    assert.match(readmeText, /SECURITY NOTICE/);
    assert.match(readmeText, /# Demo Project/);
    assert.match(readmeText, /A tiny demo\./);
    assert.equal(readmeText.split('</repo_readme>').length - 1, 1);
    assert.doesNotMatch(readmeText, /shields\.io|alert\(|hidden comment/);
    assert.match(readmeText, /\[README truncated to 500 characters\]/);
    assert.ok(readmeText.length < 1000, 'README should be truncated');

    const missingReadme = await client.callTool({
      name: 'get_repo_readme',
      arguments: { repo: 'acme/missing' },
    });
    assert.match(missingReadme.content[0].text, /未找到 acme\/missing 的 README/);
    console.log('[ok] get_repo_readme: cleaned, truncated, escaped, untrusted-wrapped');

    // Write protection: default is read-only
    const deniedAdd = await client.callTool({
      name: 'add_bookmark',
      arguments: { repo: 'acme/demo' },
    });
    assert.equal(deniedAdd.isError, true);
    assert.match(parseResult(deniedAdd).error, /OCTOPRISM_ALLOW_WRITE/);

    const deniedSave = await client.callTool({
      name: 'save_search',
      arguments: { title: 'Blocked', query: 'topic:mcp' },
    });
    assert.equal(deniedSave.isError, true);
    assert.match(parseResult(deniedSave).error, /OCTOPRISM_ALLOW_WRITE/);
    console.log('[ok] write protection: add_bookmark / save_search denied without OCTOPRISM_ALLOW_WRITE');

    // -----------------------------------------------------------------------
    // 2. Live GitHub checks (optional)
    // -----------------------------------------------------------------------
    if (withNetwork) {
      const search = parseResult(
        await client.callTool({
          name: 'search_github',
          arguments: { query: 'octoprism', dimension: 'repositories', per_page: 3 },
        }),
      );
      assert.ok(Array.isArray(search.items));
      assert.ok(search.items.length <= 3);
      assert.ok(search.items.every((item) => item.fullName && item.url));
      console.log('[ok] search_github (live):', search.totalCount, 'matches, sample:', search.items[0]?.fullName);

      const liveReadme = await client.callTool({
        name: 'get_repo_readme',
        arguments: { repo: 'https://github.com/github/gitignore', max_chars: 800 },
      });
      const liveReadmeText = liveReadme.content[0].text;
      if (liveReadme.isError && /速率限制|403/.test(liveReadmeText)) {
        console.log('[skip] get_repo_readme (live): anonymous core rate limit hit');
      } else {
        assert.match(liveReadmeText, /<repo_readme repo="github\/gitignore" untrusted="true">/);
        assert.match(liveReadmeText, /SECURITY NOTICE/);
        assert.ok(liveReadmeText.length < 1500);
        console.log('[ok] get_repo_readme (live): wrapped + truncated,', liveReadmeText.length, 'chars');
      }

      const run = parseResult(
        await client.callTool({
          name: 'run_saved_search',
          arguments: { id: 'cmd_with_baseline', per_page: 3 },
        }),
      );
      assert.equal(run.hasBaseline, true);
      assert.ok(Array.isArray(run.items));
      assert.equal(typeof run.newCount, 'number');
      console.log('[ok] run_saved_search (live): newCount =', run.newCount, 'of', run.items.length);

      const runNoBaseline = parseResult(
        await client.callTool({
          name: 'run_saved_search',
          arguments: { id: 'cmd_no_baseline', per_page: 2 },
        }),
      );
      assert.equal(runNoBaseline.hasBaseline, false);
      assert.equal(runNoBaseline.newCount, null);
      console.log('[ok] run_saved_search (live): no-baseline behavior verified');
    }
  } finally {
    await client.close();
  }

  // -------------------------------------------------------------------------
  // 3. Local backup write-back (atomic write + .bak + folder creation + dedupe)
  // -------------------------------------------------------------------------
  const { client: localWriter } = await connect({
    GITHUB_TOKEN: '',
    OCTOPRISM_ALLOW_WRITE: 'true',
  });
  try {
    const created = parseResult(
      await localWriter.callTool({
        name: 'add_bookmark',
        arguments: {
          repo: 'acme/demo',
          folder: 'Agent 工具',
          note: 'demo note',
          tags: ['MCP', 'mcp', 'demo'],
        },
      }),
    );
    assert.equal(created.action, 'created');
    assert.equal(created.metadataFetched, true);
    assert.equal(created.source.kind, 'local');
    assert.equal(created.bookmark.id, 'repo:4242');
    assert.equal(created.bookmark.title, 'acme/demo');
    assert.equal(created.bookmark.stars, 123);
    assert.equal(created.bookmark.language, 'TypeScript');
    assert.equal(created.bookmark.folderName, 'Agent 工具');
    assert.deepEqual(created.bookmark.tags, ['MCP', 'demo']);
    assert.match(created.hint, /导入备份/);

    const onDisk = await readJson(backupPath);
    assert.equal(onDisk.bookmarks.length, 3);
    assert.equal(onDisk.bookmarks[0].id, 'repo:4242');
    await access(backupBakPath);
    const backupOnDisk = await readJson(backupBakPath);
    assert.equal(backupOnDisk.bookmarks.length, 2);
    console.log('[ok] add_bookmark (local): created from repo metadata, atomic write, .bak kept');

    // Dedupe by URL → update note, keep folder/tags/savedAt
    const updated = parseResult(
      await localWriter.callTool({
        name: 'add_bookmark',
        arguments: { repo: 'https://github.com/acme/demo', note: 'updated note' },
      }),
    );
    assert.equal(updated.action, 'updated');
    assert.equal(updated.bookmark.note, 'updated note');
    assert.equal(updated.bookmark.folderName, 'Agent 工具');
    assert.deepEqual(updated.bookmark.tags, ['MCP', 'demo']);
    assert.equal(updated.bookmark.savedAt, created.bookmark.savedAt);
    assert.equal((await readJson(backupPath)).bookmarks.length, 3);
    console.log('[ok] add_bookmark (local): duplicate URL updates in place');

    // Explicit non-repo bookmark + create_folder
    const issue = parseResult(
      await localWriter.callTool({
        name: 'add_bookmark',
        arguments: {
          type: 'issue',
          url: 'https://github.com/acme/demo/issues/7',
          title: 'Demo issue',
          subtitle: 'acme/demo #7',
          folder: 'Issue 追踪',
          create_folder: true,
        },
      }),
    );
    assert.equal(issue.action, 'created');
    assert.equal(issue.folderCreated.name, 'Issue 追踪');
    assert.match(issue.folderCreated.id, /^bf_/);
    assert.equal(issue.bookmark.folderName, 'Issue 追踪');
    assert.match(issue.bookmark.id, /^issue:/);

    const unknownFolder = await localWriter.callTool({
      name: 'add_bookmark',
      arguments: {
        type: 'user',
        url: 'https://github.com/torvalds',
        title: '@torvalds',
        folder: '不存在',
      },
    });
    assert.equal(unknownFolder.isError, true);
    assert.match(parseResult(unknownFolder).error, /create_folder/);

    const missingRepo = await localWriter.callTool({
      name: 'add_bookmark',
      arguments: { repo: 'acme/missing' },
    });
    assert.equal(missingRepo.isError, true);
    assert.match(parseResult(missingRepo).error, /未找到仓库 acme\/missing/);
    console.log('[ok] add_bookmark (local): create_folder, unknown folder, missing repo');

    // save_search: create, dedupe update, create_folder
    const saved = parseResult(
      await localWriter.callTool({
        name: 'save_search',
        arguments: {
          title: 'MCP 热门',
          query: 'topic:mcp stars:>100',
          dimension: 'repositories',
          sort: 'stars',
          folder: 'AI',
        },
      }),
    );
    assert.equal(saved.action, 'created');
    assert.equal(saved.savedSearch.folderName, 'AI');
    assert.equal(saved.savedSearch.sort, 'stars');
    assert.match(saved.savedSearch.id, /^cmd_/);
    assert.equal((await readJson(backupPath)).savedCommands.length, 3);

    const savedDup = parseResult(
      await localWriter.callTool({
        name: 'save_search',
        arguments: { title: 'MCP 热门（改名）', query: 'TOPIC:MCP stars:>100' },
      }),
    );
    assert.equal(savedDup.action, 'updated');
    assert.equal(savedDup.savedSearch.id, saved.savedSearch.id);
    assert.equal(savedDup.savedSearch.title, 'MCP 热门（改名）');
    assert.equal(savedDup.savedSearch.sort, 'stars');
    assert.equal(savedDup.savedSearch.folderName, 'AI');
    assert.equal((await readJson(backupPath)).savedCommands.length, 3);

    const savedNewFolder = parseResult(
      await localWriter.callTool({
        name: 'save_search',
        arguments: {
          title: 'Rust 新项目',
          query: 'language:rust stars:>5000',
          sort: 'updated',
          order: 'asc',
          folder: '雷达',
          create_folder: true,
        },
      }),
    );
    assert.equal(savedNewFolder.action, 'created');
    assert.equal(savedNewFolder.folderCreated.name, '雷达');
    assert.match(savedNewFolder.folderCreated.id, /^cf_/);
    assert.equal(savedNewFolder.savedSearch.folderName, '雷达');
    assert.equal(savedNewFolder.savedSearch.order, 'asc');
    assert.equal((await readJson(backupPath)).savedCommands.length, 4);
    console.log('[ok] save_search (local): create, dedupe update, create_folder');

    const afterWrites = parseResult(
      await localWriter.callTool({ name: 'list_bookmarks', arguments: {} }),
    );
    assert.equal(afterWrites.total, 4);
    const afterCommands = parseResult(
      await localWriter.callTool({ name: 'list_saved_searches', arguments: {} }),
    );
    assert.equal(afterCommands.total, 4);
    console.log('[ok] write-back visible to read tools immediately');
  } finally {
    await localWriter.close();
  }

  // -------------------------------------------------------------------------
  // 4. Gist write-back (mocked Gist API; token must never be persisted/leaked)
  // -------------------------------------------------------------------------
  await writeFile(gistFile, JSON.stringify(fixture, null, 2), 'utf-8');
  await writeFile(logFile, '', 'utf-8');

  const { client: gistWriter } = await connect({
    GITHUB_TOKEN: TEST_TOKEN,
    OCTOPRISM_GIST_ID: 'gist123',
    OCTOPRISM_BACKUP_PATH: '',
    OCTOPRISM_ALLOW_WRITE: 'true',
    MOCK_GIST_FILE: gistFile,
  });
  try {
    const gistRead = await gistWriter.callTool({ name: 'list_bookmarks', arguments: {} });
    const gistListed = parseResult(gistRead);
    assert.equal(gistListed.source.kind, 'gist');
    assert.equal(gistListed.source.gistId, 'gist123');
    assert.equal(gistListed.total, 2);
    assert.ok(!gistRead.content[0].text.includes(TEST_TOKEN));

    const gistAdd = parseResult(
      await gistWriter.callTool({
        name: 'add_bookmark',
        arguments: { repo: 'acme/demo', note: 'from gist write', tags: ['mcp'] },
      }),
    );
    assert.equal(gistAdd.action, 'created');
    assert.equal(gistAdd.source.kind, 'gist');
    assert.equal(gistAdd.source.gistId, 'gist123');
    assert.match(gistAdd.hint, /从云端恢复/);

    const gistAfterAdd = await readJson(gistFile);
    assert.equal(gistAfterAdd.bookmarks.length, 3);
    const addedBookmark = gistAfterAdd.bookmarks.find((b) => b.id === 'repo:4242');
    assert.ok(addedBookmark);
    assert.equal(addedBookmark.note, 'from gist write');

    const gistSave = parseResult(
      await gistWriter.callTool({
        name: 'save_search',
        arguments: { title: 'Gist 方案', query: 'topic:mcp' },
      }),
    );
    assert.equal(gistSave.action, 'created');
    assert.equal(gistSave.source.kind, 'gist');

    const gistAfterSave = await readJson(gistFile);
    assert.equal(gistAfterSave.savedCommands.length, 3);
    assert.equal(gistAfterSave.savedCommands[0].title, 'Gist 方案');

    const gistRaw = await readFile(gistFile, 'utf-8');
    assert.ok(!gistRaw.includes(TEST_TOKEN), 'token must never be written to the Gist');
    assert.ok(!JSON.stringify(gistAdd).includes(TEST_TOKEN));
    assert.ok(!JSON.stringify(gistSave).includes(TEST_TOKEN));

    const logLines = (await readLog()).split('\n').filter(Boolean);
    const patches = logLines.filter((line) => line === 'PATCH /gists/gist123');
    assert.equal(patches.length, 2, 'expected two PATCH calls');
    assert.ok(!logLines.includes('POST /gists'), 'must PATCH the existing gist, never create a new one');
    console.log('[ok] add_bookmark / save_search (gist): PATCH existing gist, token never leaked');
  } finally {
    await gistWriter.close();
  }

  // 5. Gist read-only token → actionable permission error
  await writeFile(gistFile, JSON.stringify(fixture, null, 2), 'utf-8');
  const { client: readonlyGist } = await connect({
    GITHUB_TOKEN: TEST_TOKEN,
    OCTOPRISM_GIST_ID: 'gist123',
    OCTOPRISM_BACKUP_PATH: '',
    OCTOPRISM_ALLOW_WRITE: 'true',
    MOCK_GIST_FILE: gistFile,
    MOCK_GIST_READONLY: '1',
  });
  try {
    const denied = await readonlyGist.callTool({
      name: 'add_bookmark',
      arguments: { repo: 'acme/demo' },
    });
    assert.equal(denied.isError, true);
    const errText = parseResult(denied).error;
    assert.match(errText, /Gists 写入权限/);
    assert.ok(!errText.includes(TEST_TOKEN));
    assert.equal((await readJson(gistFile)).bookmarks.length, 2, 'gist must stay unchanged');
    console.log('[ok] gist write permission error is actionable and token-free');
  } finally {
    await readonlyGist.close();
  }

  // -------------------------------------------------------------------------
  // 6. Missing data source produces an actionable error
  // -------------------------------------------------------------------------
  const { client: bareClient } = await connect({
    GITHUB_TOKEN: '',
    OCTOPRISM_BACKUP_PATH: '',
  });
  try {
    const res = await bareClient.callTool({ name: 'list_bookmarks', arguments: {} });
    assert.equal(res.isError, true);
    assert.match(parseResult(res).error, /OCTOPRISM_BACKUP_PATH/);
    console.log('[ok] missing data source returns actionable error');
  } finally {
    await bareClient.close();
  }
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

console.log('smoke test passed');
