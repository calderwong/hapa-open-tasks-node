import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';

import fastify from 'fastify';
import { registerAccess } from '../src/auth.js';
import { createTaskClient } from '../web/session.js';

const bootstrap = '/v1/session/first-party';
const host = '127.0.0.1:8733';
const origin = 'http://' + host;
const sessionHeaders = {
  host, origin, 'sec-fetch-site': 'same-origin', 'x-hapa-intent': 'first-party-session'
};
const uiHeaders = { ...sessionHeaders, 'x-hapa-intent': 'open-tasks-ui' };

// Inject only. Fake the listener side of the socket, never the origin policy.
function fixture(t, bind = '127.0.0.1') {
  const app = fastify();
  const token = randomBytes(24).toString('hex');
  const stats = { time: 0, writes: 0, bootstraps: 0 };
  app.addHook('onRequest', async req => {
    req.raw.socket.localAddress = '127.0.0.1';
    req.raw.socket.localPort = 8733;
    if (req.url === bootstrap) stats.bootstraps++;
  });
  registerAccess(app, { host: bind, token }, () => stats.time);
  app.get('/v1/tasks', async () => ({ ok: true }));
  app.post('/v1/tasks', async () => ({ ok: true, writes: ++stats.writes }));
  t.after(() => app.close());
  const start = (headers = sessionHeaders, extra = {}) =>
    app.inject({ method: 'POST', url: bootstrap, headers, ...extra });
  return { app, token, stats, start };
}

test('bootstrap requires an exact literal-loopback context and empty POST', async t => {
  const { start, app } = fixture(t);
  for (const [key, wrong] of Object.entries({
    host: 'localhost:8733', origin: 'http://127.0.0.1:8734',
    'sec-fetch-site': 'same-site', 'x-hapa-intent': 'other'
  })) {
    const missing = { ...sessionHeaders };
    delete missing[key];
    for (const input of [missing, { ...sessionHeaders, [key]: wrong }]) {
      const response = await start(input);
      assert.equal(response.statusCode, 403, key);
      assert.equal(response.headers['set-cookie'], undefined);
    }
  }
  assert.equal((await start(sessionHeaders, { remoteAddress: '192.0.2.1' })).statusCode, 403);
  assert.equal((await fixture(t, '0.0.0.0').start()).statusCode, 403);
  assert.equal((await fixture(t, 'localhost').start()).statusCode, 403);
  assert.equal((await start(sessionHeaders, { payload: {} })).statusCode, 400);
  assert.equal((await start(sessionHeaders, { url: bootstrap + '?extra=1' })).statusCode, 400);
  assert.equal((await app.inject(bootstrap)).statusCode, 404);
});

test('opaque bounded cookie, CSRF, API header and pre-dispatch rejection', async t => {
  const { start, app, stats, token } = fixture(t);
  const issued = await start();
  assert.equal(issued.statusCode, 200);
  assert.equal(issued.headers['cache-control'], 'no-store');
  const [entry] = issued.cookies;
  assert(entry.httpOnly && entry.sameSite === 'Strict' && entry.maxAge === 900);
  assert.equal(entry.path, '/v1');
  assert(!issued.body.includes(entry.value) && !issued.body.includes(token));
  const cookie = entry.name + '=' + entry.value;
  const resumed = await start({ ...sessionHeaders, cookie });
  assert(resumed.json().csrf === issued.json().csrf);
  assert.equal(resumed.headers['set-cookie'], undefined);
  const call = (headers, method = 'GET', url = '/v1/tasks') => app.inject({ method, url, headers });
  const valid = { ...uiHeaders, cookie, 'x-hapa-csrf': issued.json().csrf };
  assert.equal((await call({ cookie })).statusCode, 401);
  const { origin: ignored, ...noOrigin } = valid;
  assert.equal((await call(noOrigin)).statusCode, 200);
  assert.equal((await call(noOrigin, 'POST')).statusCode, 403);
  assert.equal((await call({ ...valid, origin: 'null' })).statusCode, 403);
  assert.equal((await call({ ...valid, 'sec-fetch-site': 'cross-site' })).statusCode, 403);
  assert.equal((await call({ ...uiHeaders, cookie }, 'POST')).statusCode, 403);
  assert.equal((await call({ ...valid, 'x-hapa-csrf': 'mismatch' }, 'POST')).statusCode, 403);
  assert.equal((await call({ ...valid, cookie: '' }, 'POST')).statusCode, 401);
  assert.equal((await call({ ...valid, authorization: 'Bearer wrong' }, 'POST')).statusCode, 401);
  assert.equal((await call({ authorization: token })).statusCode, 401);
  const inUrl = await call({}, 'GET', '/v1/tasks?token=' + token);
  assert.equal(inUrl.statusCode, 400);
  assert(!inUrl.body.includes(token));
  assert.equal(stats.writes, 0);
  assert.equal((await call(valid, 'POST')).statusCode, 200);
  assert.equal((await call({ authorization: 'Bearer ' + token }, 'POST')).statusCode, 200);
  stats.time = 900_000;
  const expired = await call(valid, 'POST');
  assert.equal(expired.statusCode, 401);
  assert.deepEqual(expired.json(), { ok: false, error: 'SESSION_REQUIRED', dispatched: false });
  assert.equal(stats.writes, 2);
});

test('browser coalesces bootstrap and expiry, preserving one accepted write', async t => {
  const { app, stats } = fixture(t);
  let cookie;
  const api = createTaskClient(async (path, options) => {
    const { method, body, headers } = options;
    assert.equal(options.mode, 'same-origin');
    assert.equal(options.redirect, 'error');
    assert.equal(headers.Authorization, undefined);
    if (path === bootstrap) assert.equal(body, undefined);
    const result = await app.inject({
      method, url: path, payload: body,
      headers: { host, 'sec-fetch-site': 'same-origin', ...(method === 'POST' && { origin }),
        ...(cookie && { cookie }), ...headers }
    });
    if (result.cookies[0]) cookie = result.cookies[0].name + '=' + result.cookies[0].value;
    return new Response(result.body, { status: result.statusCode });
  });
  const read = () => api('/v1/tasks');
  await Promise.all([read(), read(), read()]);
  assert.equal(stats.bootstraps, 1);
  stats.time = 901_000;
  await Promise.all([read(), api('/v1/tasks', { method: 'POST', json: {} }), read()]);
  assert.equal(stats.bootstraps, 2);
  assert.equal(stats.writes, 1);
});

test('no ambiguous replay after network failure, untyped errors or a second rejection', async () => {
  const expired = { error: 'SESSION_REQUIRED', dispatched: false };
  for (const [code, value, expected] of [
    [0, null, 1], [500, expired, 1], [401, { error: 'SESSION_REQUIRED' }, 1],
    [401, { ...expired, dispatched: true }, 1], [403, expired, 1], [401, expired, 2]
  ]) {
    let attempts = 0;
    const api = createTaskClient(async path => {
      if (path === bootstrap) return Response.json({ ok: true, csrf: 'fixture' });
      attempts++;
      if (!code) throw new Error('offline');
      return Response.json(value, { status: code });
    });
    await assert.rejects(api('/v1/tasks', { method: 'POST', json: {} }));
    assert.equal(attempts, expected);
  }
});

test('browser has no token input or bearer persistence and CLI never prints the credential', () => {
  const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
  const browser = read('web/index.html') + read('web/session.js');
  assert.doesNotMatch(browser, /tokenInput|Authorization|\.node_token|localStorage\.(setItem|getItem)|document\.cookie/);
  assert.match(browser, /localStorage\.removeItem\('hapa_open_tasks_dev_token_v1'\)/);
  assert.doesNotMatch(read('src/cli.js'), /console\..*config\.token/);
});
