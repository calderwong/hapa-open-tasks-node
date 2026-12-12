import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';

import assert from 'node:assert/strict';
import test from 'node:test';

import Database from 'better-sqlite3';

import { getRepoRoot } from '../src/config.js';
import { createTaskClient } from '../web/session.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadRuntime(runtimeFilePath) {
  try {
    const txt = fs.readFileSync(runtimeFilePath, 'utf8');
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

async function waitForRuntime(runtimeFilePath, child, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs && child.exitCode === null && !child.signalCode) {
    const runtime = loadRuntime(runtimeFilePath);
    if (runtime && runtime.base_url) return runtime;
    await sleep(150);
  }
  return null;
}

async function fetchJson(url, { timeoutMs = 4000, ...opts } = {}) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: ac.signal });
    const txt = await res.text();
    let json = null;
    try {
      json = JSON.parse(txt);
    } catch {
      json = null;
    }
    return { status: res.status, json, text: txt };
  } finally {
    clearTimeout(t);
  }
}

async function stopFixture(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  for (const signal of ['SIGTERM', 'SIGKILL']) {
    const exit = once(child, 'exit', { signal: AbortSignal.timeout(6000) });
    child.kill(signal);
    try {
      await exit;
      return;
    } catch (err) {
      if (err.name !== 'AbortError' || signal === 'SIGKILL') throw err;
      if (child.exitCode !== null || child.signalCode !== null) return;
    }
  }
}

function normalizeIsoForFilename(iso) {
  return String(iso).replace(/[:.]/g, '-');
}

test('hapa-open-tasks-node self test', async () => {
  const repoRoot = getRepoRoot();
  const startedAt = new Date().toISOString();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hapa-open-tasks-selftest-'));

  const storageDir = path.join(tempDir, 'storage');
  const markdownRoot = path.join(tempDir, 'markdown');
  const runtimeFilePath = path.join(tempDir, 'runtime.json');

  fs.mkdirSync(storageDir, { recursive: true });
  fs.mkdirSync(markdownRoot, { recursive: true });

  const markdownFilePath = path.join(markdownRoot, 'note.md');
  fs.writeFileSync(markdownFilePath, '# Self Test\n\nHello from self test.\n', 'utf8');

  const token = randomBytes(32).toString('hex');
  const dbPath = path.join(storageDir, 'open_tasks.db');

  const env = {
    PATH: path.dirname(process.execPath),
    HOME: tempDir,
    TMPDIR: tempDir,
    HAPA_OPEN_TASKS_ALLOW_QUERY_TOKEN: '1', // Retired flag cannot re-enable URL credentials.
    HAPA_OPEN_TASKS_HOST: '127.0.0.1',
    HAPA_OPEN_TASKS_PORT: '0',
    HAPA_OPEN_TASKS_TOKEN: token,
    HAPA_OPEN_TASKS_STORAGE_DIR: storageDir,
    HAPA_OPEN_TASKS_DB_PATH: dbPath,
    HAPA_OPEN_TASKS_MARKDOWN_ROOTS: markdownRoot,
    HAPA_OPEN_TASKS_RUNTIME_FILE: runtimeFilePath
  };

  const report = {
    ok: false,
    started_at: startedAt,
    temp_dir: tempDir,
    runtime: null,
    base_url: null,
    db_path: dbPath,
    task_id: null,
    system: null,
    steps: [],
    errors: []
  };

  const reportDir = path.join(repoRoot, 'artifacts', 'self_test');
  const reportPathLatest = path.join(reportDir, 'open_tasks_self_test_latest.json');
  const reportPathTimestamped = path.join(
    reportDir,
    `open_tasks_self_test__${normalizeIsoForFilename(startedAt)}.json`
  );

  let child = null;
  let stdout = '';
  let stderr = '';

  const writeReport = () => {
    try {
      fs.mkdirSync(reportDir, { recursive: true });
      const payload = {
        ...report,
        finished_at: new Date().toISOString()
      };
      fs.writeFileSync(reportPathLatest, JSON.stringify(payload, null, 2), 'utf8');
      fs.writeFileSync(reportPathTimestamped, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
    }
  };

  try {
    const serverPath = path.join(repoRoot, 'src', 'server.js');
    child = spawn(process.execPath, [serverPath], {
      cwd: repoRoot,
      env,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    child.stdout.on('data', (d) => {
      stdout = (stdout + d.toString()).slice(-16_384);
    });
    child.stderr.on('data', (d) => {
      stderr = (stderr + d.toString()).slice(-16_384);
    });

    report.steps.push({ step: 'spawn', ts: new Date().toISOString() });

    const runtime = await waitForRuntime(runtimeFilePath, child);
    const failure = /\b(?:E[A-Z_]{3,32}|MODULE_NOT_FOUND)\b/.exec(stderr)?.[0] || 'no runtime receipt';
    assert(runtime, 'Isolated test server startup failed: ' + failure);

    assert(!JSON.stringify(runtime).includes(token) && !('token_file' in runtime));
    report.runtime = runtime;
    report.base_url = runtime.base_url;

    report.steps.push({ step: 'runtime_ready', ts: new Date().toISOString(), base_url: runtime.base_url });

    const health = await fetchJson(`${runtime.base_url}/health`, { timeoutMs: 2000 });
    assert.equal(health.status, 200);
    assert.equal(health.json?.ok, true);

    report.steps.push({ step: 'health', ts: new Date().toISOString() });

    const createNoAuth = await fetchJson(`${runtime.base_url}/v1/tasks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Self Test Task (unauth)' })
    });
    assert.equal(createNoAuth.status, 401);

    report.steps.push({ step: 'write_requires_auth', ts: new Date().toISOString() });

    const authHeaders = {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json'
    };

    const get = (path, headers = {}) => fetchJson(runtime.base_url + path, { headers });
    for (const route of ['/capabilities', '/v1/capabilities', '/v1/system', '/v1/tasks',
      '/v1/tasks/example', '/v1/events', '/v1/status-definitions', '/v1/markdown']) {
      assert.equal((await get(route)).status, 401, route);
    }
    assert.equal((await get('/v1/tasks?token=' + token)).status, 400);
    const caps = await get('/capabilities', authHeaders);
    assert.equal(caps.json?.open_read, false);
    assert.equal((await get('/v1/capabilities', authHeaders)).status, 200);
    const shell = await get('/');
    assert.equal(shell.status, 200);
    assert.equal((await get('/session.js')).status, 200);
    assert.match(shell.text, /import \{ createTaskClient \} from '\.\/session\.js'/);
    assert.doesNotMatch(shell.text, /tokenInput|Authorization/);
    assert(![shell.text, health.text, caps.text].some(value => value.includes(token)));
    report.steps.push({ step: 'private_reads_and_public_health', ts: new Date().toISOString() });

    const created = await fetchJson(`${runtime.base_url}/v1/tasks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ title: 'Self Test Task', actor: 'self_test' })
    });

    assert.equal(created.status, 200);
    assert.equal(created.json?.ok, true);
    assert(created.json?.task?.task_id);

    const taskId = created.json.task.task_id;
    report.task_id = taskId;

    report.steps.push({ step: 'task_created', ts: new Date().toISOString(), task_id: taskId });

    // Browser-equivalent transport with a private cookie jar. The page code
    // itself receives no Set-Cookie value and supplies no API credential.
    let cookie;
    let csrf;
    const browser = createTaskClient(async (route, opts) => {
      const headers = { ...opts.headers, 'sec-fetch-site': 'same-origin' };
      if (opts.method !== 'GET') headers.origin = runtime.base_url;
      if (cookie) headers.cookie = cookie;
      const response = await fetch(runtime.base_url + route, { ...opts, headers, signal: AbortSignal.timeout(4000) });
      const issued = response.headers.get('set-cookie');
      if (issued) {
        assert(issued.includes('HttpOnly') && issued.includes('SameSite=Strict'));
        cookie = issued.split(';')[0];
      }
      const value = await response.text();
      if (route === '/v1/session/first-party') {
        assert(cookie && !value.includes(token) && !value.includes(cookie.split('=')[1]));
        csrf = JSON.parse(value).csrf;
      }
      return new Response(value, { status: response.status });
    });
    const detail = await browser('/v1/tasks/' + taskId);
    assert.equal(detail.task.task_id, taskId);
    const before = await browser('/v1/system');
    const rejected = await fetchJson(runtime.base_url + '/v1/tasks/' + taskId, {
      method: 'PATCH', headers: { origin: runtime.base_url, cookie, 'sec-fetch-site': 'same-origin',
        'x-hapa-intent': 'open-tasks-ui', 'content-type': 'application/json' },
      body: JSON.stringify({ status_key: 'DONE' })
    });
    assert.equal(rejected.status, 403);
    assert.equal((await browser('/v1/system')).event_log_length, before.event_log_length);
    const changed = await browser('/v1/tasks/' + taskId, { method: 'PATCH', json: { status_key: 'IN_PROGRESS' } });
    assert.equal(changed.task.status_key, 'IN_PROGRESS');
    assert.equal((await browser('/v1/system')).event_log_length, before.event_log_length + 1);
    report.steps.push({ step: 'browser_session_and_csrf_before_append', ts: new Date().toISOString() });

    const updated = await fetchJson(`${runtime.base_url}/v1/tasks/${taskId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status_key: 'DONE', actor: 'self_test' })
    });

    assert.equal(updated.status, 200);
    assert.equal(updated.json?.task?.status_key, 'DONE');

    report.steps.push({ step: 'task_updated', ts: new Date().toISOString(), status_key: 'DONE' });

    const refAdded = await fetchJson(`${runtime.base_url}/v1/tasks/${taskId}/refs`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ kind: 'markdown', path: markdownFilePath, label: 'Self test note', actor: 'self_test' })
    });

    assert.equal(refAdded.status, 200);
    assert.equal(refAdded.json?.ok, true);

    report.steps.push({ step: 'ref_added', ts: new Date().toISOString(), path: markdownFilePath });

    const markdown = await get(`/v1/markdown?path=${encodeURIComponent(markdownFilePath)}`, authHeaders);
    assert.equal(markdown.status, 200);
    assert.equal(markdown.json?.ok, true);
    assert.equal(markdown.json?.path, markdownFilePath);

    report.steps.push({ step: 'markdown_preview', ts: new Date().toISOString() });

    const system = await get('/v1/system', authHeaders);
    assert.equal(system.status, 200);
    assert.equal(system.json?.ok, true);
    assert.equal(system.json.port, runtime.port);

    report.system = system.json;
    assert(Number.isFinite(system.json?.event_log_length));
    assert(system.json.event_log_length >= 8);

    report.steps.push({ step: 'system', ts: new Date().toISOString(), event_log_length: system.json.event_log_length });

    const db = new Database(dbPath);
    const row = db.prepare('SELECT task_id, status_key, title FROM tasks WHERE task_id = ?').get(taskId);
    db.close();

    assert(row);
    assert.equal(row.status_key, 'DONE');

    report.steps.push({ step: 'sqlite_projection', ts: new Date().toISOString() });

    assert(![token, csrf, cookie.split('=')[1]].some(value => !value || (stdout + stderr).includes(value)));
    report.ok = true;
  } catch (err) {
    report.errors.push(String(err?.stack || err));
    throw err;
  } finally {
    try {
      await stopFixture(child);
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (err) {
      report.ok = false;
      report.errors.push(String(err?.message || err));
      throw err;
    } finally {
      writeReport();
    }
  }
});
