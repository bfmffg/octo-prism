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
import { ElicitRequestSchema } from '@modelcontextprotocol/sdk/types.js';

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
const elicitBackupPath = join(tempDir, 'elicit-backup.json');
const gistFile = join(tempDir, 'gist-content.json');
const logFile = join(tempDir, 'mock.log');
const backupBakPath = `${backupPath}.bak`;

await writeFile(backupPath, JSON.stringify(fixture, null, 2), 'utf-8');
await writeFile(elicitBackupPath, JSON.stringify(fixture, null, 2), 'utf-8');
await writeFile(gistFile, JSON.stringify(fixture, null, 2), 'utf-8');
await writeFile(logFile, '', 'utf-8');

function parseResult(result) {
  assert.ok(result.content?.[0]?.text, 'tool result should contain text content');
  const parsed = JSON.parse(result.content[0].text);
  if (!result.isError && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    assert.ok(result.structuredContent, 'structuredContent should be returned alongside JSON text');
    assert.deepEqual(result.structuredContent, parsed);
  }
  return parsed;
}

async function connect(env, options = {}) {
  const client = new Client(
    { name: 'octoprism-mcp-smoke', version: '0.0.0' },
    options.capabilities ? { capabilities: options.capabilities } : undefined,
  );
  if (options.onElicit) {
    client.setRequestHandler(ElicitRequestSchema, async (request) =>
      options.onElicit(request),
    );
  }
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
      'add_bookmarks',
      'delete_saved_search',
      'get_repo',
      'get_repo_readme',
      'list_bookmarks',
      'list_my_stars',
      'list_saved_searches',
      'mark_saved_search_seen',
      'remove_bookmark',
      'run_saved_search',
      'save_search',
      'search_bookmarks',
      'search_github',
    ]);
    assert.ok(
      tools.every((tool) => Boolean(tool.outputSchema)),
      'every tool should declare an outputSchema',
    );
    console.log('[ok] tools/list:', toolNames.join(', '), '· all with outputSchema');

    const instructions = client.getInstructions();
    assert.ok(instructions, 'server instructions should be present');
    assert.match(instructions, /untrusted/i);
    assert.match(instructions, /OCTOPRISM_ALLOW_WRITE/);
    assert.match(instructions, /evaluate_repo/);
    console.log('[ok] server instructions expose security, prompts and write-gating guidance');

    const { prompts } = await client.listPrompts();
    const promptNames = prompts.map((prompt) => prompt.name).sort();
    assert.deepEqual(promptNames, [
      'evaluate_repo',
      'radar_digest',
      'search_to_bookmarks',
      'stars_triage',
    ]);
    const evalPrompt = await client.getPrompt({
      name: 'evaluate_repo',
      arguments: { repo: 'acme/demo', folder: 'Agent 工具' },
    });
    const evalText = evalPrompt.messages[0].content.text;
    assert.match(evalText, /acme\/demo/);
    assert.match(evalText, /get_repo_readme/);
    assert.match(evalText, /untrusted/i);
    const radarPrompt = await client.getPrompt({ name: 'radar_digest', arguments: {} });
    assert.match(radarPrompt.messages[0].content.text, /mark_saved_search_seen/);
    const completion = await client.complete({
      ref: { type: 'ref/prompt', name: 'evaluate_repo' },
      argument: { name: 'folder', value: 'Agent' },
    });
    assert.ok(completion.completion.values.includes('Agent 工具'));
    console.log('[ok] prompts/list, prompts/get and folder argument completion');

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
    assert.equal(readme.structuredContent.untrusted, true);
    assert.equal(readme.structuredContent.found, true);
    assert.equal(readme.structuredContent.repo, 'acme/demo');
    assert.equal(readme.structuredContent.truncated, true);

    const missingReadme = await client.callTool({
      name: 'get_repo_readme',
      arguments: { repo: 'acme/missing' },
    });
    assert.match(missingReadme.content[0].text, /未找到 acme\/missing 的 README/);
    assert.equal(missingReadme.structuredContent.found, false);
    console.log('[ok] get_repo_readme: cleaned, truncated, wrapped, structured output');

    // get_repo via mocked GitHub API
    const repoDetails = parseResult(
      await client.callTool({
        name: 'get_repo',
        arguments: { repo: 'https://github.com/acme/demo' },
      }),
    );
    assert.equal(repoDetails.fullName, 'acme/demo');
    assert.equal(repoDetails.stars, 123);
    assert.equal(repoDetails.license, 'MIT');
    assert.equal(repoDetails.homepage, 'https://demo.example');
    assert.equal(repoDetails.defaultBranch, 'main');
    assert.deepEqual(repoDetails.topics, ['demo', 'mcp']);
    const missingRepoDetails = await client.callTool({
      name: 'get_repo',
      arguments: { repo: 'acme/missing' },
    });
    assert.equal(missingRepoDetails.isError, true);
    assert.match(parseResult(missingRepoDetails).error, /未找到仓库 acme\/missing/);
    console.log('[ok] get_repo: metadata and 404 handling');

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

    const deniedRemove = await client.callTool({
      name: 'remove_bookmark',
      arguments: { id: 'bm1' },
    });
    assert.equal(deniedRemove.isError, true);
    assert.match(parseResult(deniedRemove).error, /OCTOPRISM_ALLOW_WRITE/);

    const deniedDelete = await client.callTool({
      name: 'delete_saved_search',
      arguments: { id: 'cmd_with_baseline' },
    });
    assert.equal(deniedDelete.isError, true);
    assert.match(parseResult(deniedDelete).error, /OCTOPRISM_ALLOW_WRITE/);

    const deniedBatch = await client.callTool({
      name: 'add_bookmarks',
      arguments: { items: [{ repo: 'acme/demo' }] },
    });
    assert.equal(deniedBatch.isError, true);
    assert.match(parseResult(deniedBatch).error, /OCTOPRISM_ALLOW_WRITE/);

    const deniedMark = await client.callTool({
      name: 'mark_saved_search_seen',
      arguments: { id: 'cmd_with_baseline', item_ids: ['repo:1'] },
    });
    assert.equal(deniedMark.isError, true);
    assert.match(parseResult(deniedMark).error, /OCTOPRISM_ALLOW_WRITE/);
    console.log('[ok] write protection: all six write tools denied without OCTOPRISM_ALLOW_WRITE');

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

    // Explicit issue bookmark: metadata + web-app-compatible id resolved from the URL
    const issue = parseResult(
      await localWriter.callTool({
        name: 'add_bookmark',
        arguments: {
          type: 'issue',
          url: 'https://github.com/acme/demo/issues/7',
          folder: 'Issue 追踪',
          create_folder: true,
        },
      }),
    );
    assert.equal(issue.action, 'created');
    assert.equal(issue.metadataFetched, true);
    assert.equal(issue.folderCreated.name, 'Issue 追踪');
    assert.match(issue.folderCreated.id, /^bf_/);
    assert.equal(issue.bookmark.folderName, 'Issue 追踪');
    assert.equal(issue.bookmark.id, 'issue:777');
    assert.equal(issue.bookmark.title, 'Demo issue');
    assert.equal(issue.bookmark.subtitle, 'acme/demo #7');
    assert.equal(issue.bookmark.avatarUrl, 'https://avatars.example/alice');

    // Explicit user bookmark: metadata + id resolved from the URL, no title needed
    const user = parseResult(
      await localWriter.callTool({
        name: 'add_bookmark',
        arguments: {
          type: 'user',
          url: 'https://github.com/torvalds',
          folder: 'Agent 工具',
        },
      }),
    );
    assert.equal(user.action, 'created');
    assert.equal(user.metadataFetched, true);
    assert.equal(user.bookmark.id, 'user:1024025');
    assert.equal(user.bookmark.title, '@torvalds');
    assert.equal(user.bookmark.subtitle, 'User');
    assert.equal(user.bookmark.avatarUrl, 'https://avatars.example/torvalds');
    assert.equal(user.bookmark.folderName, 'Agent 工具');

    // Repo URL without repo param also resolves metadata and dedupes by id
    const viaUrl = parseResult(
      await localWriter.callTool({
        name: 'add_bookmark',
        arguments: { url: 'https://github.com/acme/demo', note: 'updated via url' },
      }),
    );
    assert.equal(viaUrl.action, 'updated');
    assert.equal(viaUrl.metadataFetched, true);
    assert.equal(viaUrl.bookmark.id, 'repo:4242');
    assert.equal(viaUrl.bookmark.note, 'updated via url');

    const unknownFolder = await localWriter.callTool({
      name: 'add_bookmark',
      arguments: {
        type: 'user',
        url: 'https://github.com/octocat',
        title: '@octocat',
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
    console.log('[ok] add_bookmark (local): repo/issue/user metadata, web-app ids, folder errors');

    // Batch add_bookmarks: one atomic write for create + update
    const batch = parseResult(
      await localWriter.callTool({
        name: 'add_bookmarks',
        arguments: {
          folder: 'Agent 工具',
          items: [
            { repo: 'acme/extra', note: 'batch new', tags: ['batch'] },
            { repo: 'acme/demo', note: 'batch update' },
          ],
        },
      }),
    );
    assert.equal(batch.created, 1);
    assert.equal(batch.updated, 1);
    assert.equal(batch.total, 2);
    const batchExtra = batch.results.find((result) => result.action === 'created');
    assert.equal(batchExtra.bookmark.id, 'repo:5353');
    assert.equal(batchExtra.bookmark.folderName, 'Agent 工具');
    assert.equal(batchExtra.bookmark.note, 'batch new');
    assert.deepEqual(batchExtra.bookmark.tags, ['batch']);
    const batchUpdate = batch.results.find((result) => result.action === 'updated');
    assert.equal(batchUpdate.bookmark.id, 'repo:4242');
    assert.equal(batchUpdate.bookmark.note, 'batch update');
    assert.equal((await readJson(backupPath)).bookmarks.length, 6);

    const batchMissingFolder = await localWriter.callTool({
      name: 'add_bookmarks',
      arguments: { items: [{ repo: 'acme/extra', folder: '不存在' }] },
    });
    assert.equal(batchMissingFolder.isError, true);
    assert.match(parseResult(batchMissingFolder).error, /create_folder/);
    assert.equal((await readJson(backupPath)).bookmarks.length, 6);
    console.log('[ok] add_bookmarks: atomic batch create/update, folder error rolls back');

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

    // mark_saved_search_seen: first snapshot then incremental diff
    const markedFirst = parseResult(
      await localWriter.callTool({
        name: 'mark_saved_search_seen',
        arguments: { id: saved.savedSearch.id, item_ids: ['repo:1', 'repo:2'] },
      }),
    );
    assert.equal(markedFirst.action, 'updated');
    assert.equal(markedFirst.newCount, 0);
    assert.equal(markedFirst.seenCount, 2);
    assert.equal(markedFirst.savedSearch.lastSeenCount, 2);

    const markedSecond = parseResult(
      await localWriter.callTool({
        name: 'mark_saved_search_seen',
        arguments: { id: saved.savedSearch.id, item_ids: ['repo:2', 'repo:3'] },
      }),
    );
    assert.equal(markedSecond.newCount, 1);
    assert.equal(markedSecond.seenCount, 3);
    assert.equal(markedSecond.savedSearch.lastNewCount, 1);
    const savedOnDisk = (await readJson(backupPath)).savedCommands.find(
      (command) => command.id === saved.savedSearch.id,
    );
    assert.equal(savedOnDisk.lastSeenIds.length, 3);
    assert.equal(savedOnDisk.lastNewCount, 1);

    const markMissing = await localWriter.callTool({
      name: 'mark_saved_search_seen',
      arguments: { id: 'cmd_missing', item_ids: ['repo:1'] },
    });
    assert.equal(markMissing.isError, true);
    assert.match(parseResult(markMissing).error, /未找到搜索方案/);
    console.log('[ok] mark_saved_search_seen: snapshot merge, newCount diff, missing id error');

    const afterWrites = parseResult(
      await localWriter.callTool({ name: 'list_bookmarks', arguments: {} }),
    );
    assert.equal(afterWrites.total, 6);
    const afterCommands = parseResult(
      await localWriter.callTool({ name: 'list_saved_searches', arguments: {} }),
    );
    assert.equal(afterCommands.total, 4);
    console.log('[ok] write-back visible to read tools immediately');

    // remove_bookmark by id and by URL (trailing slash ignored)
    const removedRepo = parseResult(
      await localWriter.callTool({
        name: 'remove_bookmark',
        arguments: { id: 'repo:4242' },
      }),
    );
    assert.equal(removedRepo.action, 'removed');
    assert.equal(removedRepo.removed.id, 'repo:4242');
    assert.equal(removedRepo.remainingCount, 5);

    const removedUser = parseResult(
      await localWriter.callTool({
        name: 'remove_bookmark',
        arguments: { url: 'https://github.com/torvalds/' },
      }),
    );
    assert.equal(removedUser.removed.id, 'user:1024025');
    assert.equal(removedUser.remainingCount, 4);

    const removeMissing = await localWriter.callTool({
      name: 'remove_bookmark',
      arguments: { id: 'repo:404' },
    });
    assert.equal(removeMissing.isError, true);
    assert.match(parseResult(removeMissing).error, /未找到匹配的书签/);

    const removeNoArg = await localWriter.callTool({
      name: 'remove_bookmark',
      arguments: {},
    });
    assert.equal(removeNoArg.isError, true);
    console.log('[ok] remove_bookmark: by id, by URL, missing and empty-arg errors');

    // delete_saved_search by id and by exact title (case-insensitive)
    const deletedById = parseResult(
      await localWriter.callTool({
        name: 'delete_saved_search',
        arguments: { id: savedDup.savedSearch.id },
      }),
    );
    assert.equal(deletedById.action, 'deleted');
    assert.equal(deletedById.deleted.id, saved.savedSearch.id);
    assert.equal(deletedById.remainingCount, 3);

    const deletedByTitle = parseResult(
      await localWriter.callTool({
        name: 'delete_saved_search',
        arguments: { title: 'rust 新项目' },
      }),
    );
    assert.equal(deletedByTitle.deleted.id, savedNewFolder.savedSearch.id);
    assert.equal(deletedByTitle.remainingCount, 2);

    const deleteMissing = await localWriter.callTool({
      name: 'delete_saved_search',
      arguments: { id: 'cmd_missing' },
    });
    assert.equal(deleteMissing.isError, true);
    assert.match(parseResult(deleteMissing).error, /未找到匹配的搜索方案/);
    console.log('[ok] delete_saved_search: by id, by title, missing error');

    assert.equal((await readJson(backupPath)).bookmarks.length, 4);
    assert.equal((await readJson(backupPath)).savedCommands.length, 2);
    console.log('[ok] deletions persisted to local backup');
  } finally {
    await localWriter.close();
  }

  // -------------------------------------------------------------------------
  // 3b. Elicitation: folder creation confirmation + destructive confirmations
  // -------------------------------------------------------------------------
  const elicitRequests = [];
  const elicitAnswers = [];
  const { client: elicitClient } = await connect(
    {
      GITHUB_TOKEN: '',
      OCTOPRISM_BACKUP_PATH: elicitBackupPath,
      OCTOPRISM_ALLOW_WRITE: 'true',
    },
    {
      capabilities: { elicitation: {} },
      onElicit: async (request) => {
        elicitRequests.push(request);
        return elicitAnswers.shift() ?? { action: 'decline' };
      },
    },
  );
  try {
    // Missing folder + user accepts creation
    elicitAnswers.push({ action: 'accept', content: { create_folder: true } });
    const createdFolder = parseResult(
      await elicitClient.callTool({
        name: 'add_bookmark',
        arguments: {
          type: 'user',
          url: 'https://github.com/torvalds',
          folder: 'Elicit 文件夹',
        },
      }),
    );
    assert.equal(createdFolder.action, 'created');
    assert.equal(createdFolder.folderCreated.name, 'Elicit 文件夹');
    assert.equal(elicitRequests.length, 1);
    assert.match(elicitRequests[0].params.message, /Elicit 文件夹/);
    assert.equal(
      elicitRequests[0].params.requestedSchema.properties.create_folder.type,
      'boolean',
    );

    // Missing folder + user declines → normal actionable error, nothing created
    elicitAnswers.push({ action: 'decline' });
    const deniedFolder = await elicitClient.callTool({
      name: 'add_bookmark',
      arguments: {
        type: 'user',
        url: 'https://github.com/torvalds',
        folder: 'Denied 文件夹',
      },
    });
    assert.equal(deniedFolder.isError, true);
    assert.match(parseResult(deniedFolder).error, /create_folder/);

    // Destructive remove: decline keeps the bookmark
    elicitAnswers.push({ action: 'decline' });
    const declinedRemove = await elicitClient.callTool({
      name: 'remove_bookmark',
      arguments: { id: 'bm1' },
    });
    assert.equal(declinedRemove.isError, true);
    assert.match(parseResult(declinedRemove).error, /用户取消/);
    assert.equal(
      parseResult(await elicitClient.callTool({ name: 'list_bookmarks', arguments: {} })).total,
      3,
    );

    // Destructive remove: accept removes it
    elicitAnswers.push({ action: 'accept', content: { confirm: true } });
    const confirmedRemove = parseResult(
      await elicitClient.callTool({
        name: 'remove_bookmark',
        arguments: { id: 'bm1' },
      }),
    );
    assert.equal(confirmedRemove.action, 'removed');
    assert.equal(confirmedRemove.remainingCount, 2);

    // Destructive delete saved search: decline then accept
    elicitAnswers.push({ action: 'decline' });
    const declinedDelete = await elicitClient.callTool({
      name: 'delete_saved_search',
      arguments: { id: 'cmd_no_baseline' },
    });
    assert.equal(declinedDelete.isError, true);
    assert.match(parseResult(declinedDelete).error, /用户取消/);

    elicitAnswers.push({ action: 'accept', content: { confirm: true } });
    const confirmedDelete = parseResult(
      await elicitClient.callTool({
        name: 'delete_saved_search',
        arguments: { id: 'cmd_no_baseline' },
      }),
    );
    assert.equal(confirmedDelete.action, 'deleted');
    assert.equal(confirmedDelete.remainingCount, 1);
    assert.equal(elicitRequests.length, 6);
    console.log('[ok] elicitation: folder creation + destructive confirmations (accept/decline)');
  } finally {
    await elicitClient.close();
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

    const gistRemove = parseResult(
      await gistWriter.callTool({
        name: 'remove_bookmark',
        arguments: { id: 'repo:4242' },
      }),
    );
    assert.equal(gistRemove.action, 'removed');
    assert.equal(gistRemove.source.kind, 'gist');
    const gistAfterRemove = await readJson(gistFile);
    assert.equal(gistAfterRemove.bookmarks.length, 2);
    assert.equal(gistAfterRemove.savedCommands.length, 3);

    const gistRaw = await readFile(gistFile, 'utf-8');
    assert.ok(!gistRaw.includes(TEST_TOKEN), 'token must never be written to the Gist');
    assert.ok(!JSON.stringify(gistAdd).includes(TEST_TOKEN));
    assert.ok(!JSON.stringify(gistSave).includes(TEST_TOKEN));
    assert.ok(!JSON.stringify(gistRemove).includes(TEST_TOKEN));

    const logLines = (await readLog()).split('\n').filter(Boolean);
    const patches = logLines.filter((line) => line === 'PATCH /gists/gist123');
    assert.equal(patches.length, 3, 'expected three PATCH calls');
    assert.ok(!logLines.includes('POST /gists'), 'must PATCH the existing gist, never create a new one');
    console.log('[ok] add/save/remove (gist): PATCH existing gist, token never leaked');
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
