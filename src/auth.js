import { randomBytes, timingSafeEqual } from 'node:crypto';
import { isIPv4 } from 'node:net';

const lifetimeSeconds = 900;
const maxSessions = 64;
const bootstrap = '/v1/session/first-party';
const randomValue = () => randomBytes(32).toString('base64url');

function matches(actual, expected) {
  if (!actual || !expected) return false;
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function loopback(host) {
  return host === '::1' || (isIPv4(host) && host.startsWith('127.'));
}

export function authority(host, port) {
  const literal = host === '::1' ? '[::1]' : host;
  return port === 80 ? literal : `${literal}:${port}`;
}

// Bind to the configured literal AND the socket. Never derive trust from Host,
// forwarded headers, a proxy address or the request's own claimed origin.
function firstParty(req, host, intent) {
  const { localAddress, remoteAddress, localPort } = req.raw.socket;
  if (!localPort || !loopback(host) || localAddress !== host || !loopback(remoteAddress)) return false;
  const expected = authority(host, localPort);
  const headers = req.headers;
  const originOptional = req.method === 'GET' || req.method === 'HEAD';
  return headers.host === expected &&
    ((originOptional && headers.origin === undefined) || headers.origin === 'http://' + expected) &&
    headers['sec-fetch-site'] === 'same-origin' &&
    headers['x-hapa-intent'] === intent;
}

function reject(reply, status, error) {
  return reply.code(status).send({ ok: false, error, dispatched: false });
}

export function registerAccess(app, { host, token }, now = Date.now) {
  // This bounded map belongs to this server process only. No timers, persisted
  // credentials, renewal on activity or session identifiers in JSON.
  const sessions = new Map();
  const cookieName = (req) => 'open_tasks_' + req.raw.socket.localPort;

  function lookup(req) {
    const prefix = cookieName(req) + '=';
    const values = (req.headers.cookie || '').split(';').map(s => s.trim()).filter(s => s.startsWith(prefix));
    if (values.length !== 1) return null;
    const session = sessions.get(values[0].slice(prefix.length));
    return session && session.expires > now() ? session : null;
  }

  app.addHook('onRequest', async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Referrer-Policy', 'no-referrer')
      .header('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; script-src-attr 'none'");
    if (Object.hasOwn(req.query || {}, 'token') || Object.hasOwn(req.query || {}, 'access_token')) {
      return reject(reply, 400, 'URL_CREDENTIAL_REJECTED');
    }
    // Use the matched route template, including Fastify's automatic HEAD
    // routes. Only static files, health and the separately gated bootstrap
    // are reachable without an authenticated principal.
    const route = req.routeOptions.url;
    if (!route || route === '/*' || route === '/health' || route === bootstrap) return;
    const headers = req.headers;
    if (headers.authorization !== undefined) {
      const bearer = /^Bearer ([^\s]+)$/i.exec(headers.authorization);
      if (!matches(bearer?.[1], token)) return reject(reply, 401, 'UNAUTHORIZED');
      return;
    }
    if (!headers['x-hapa-intent']) return reject(reply, 401, 'UNAUTHORIZED');
    if (!firstParty(req, host, 'open-tasks-ui')) return reject(reply, 403, 'FIRST_PARTY_REQUIRED');
    const session = lookup(req);
    if (!session) return reject(reply, 401, 'SESSION_REQUIRED');
    if (!['GET', 'HEAD'].includes(req.method) && !matches(headers['x-hapa-csrf'], session.csrf)) {
      return reject(reply, 403, 'CSRF_REQUIRED');
    }
  });

  app.post(bootstrap, async (req, reply) => {
    if (!firstParty(req, host, 'first-party-session') || req.headers.authorization !== undefined) {
      return reject(reply, 403, 'FIRST_PARTY_REQUIRED');
    }
    if (req.raw.url !== bootstrap || req.headers['transfer-encoding'] ||
        Number(req.headers['content-length'] || 0) !== 0 || req.body !== undefined) {
      return reject(reply, 400, 'EMPTY_REQUEST_REQUIRED');
    }
    let session = lookup(req);
    if (!session) {
      const time = now();
      for (const [id, entry] of sessions) {
        if (entry.expires <= time) sessions.delete(id);
      }
      if (sessions.size >= maxSessions) sessions.delete(sessions.keys().next().value);
      const id = randomValue();
      session = { expires: time + lifetimeSeconds * 1000, csrf: randomValue() };
      sessions.set(id, session);
      reply.header('Set-Cookie', `${cookieName(req)}=${id}; Path=/v1; Max-Age=${lifetimeSeconds}; HttpOnly; SameSite=Strict`);
    }
    // The page-local anti-forgery value alone grants no access.
    return { ok: true, csrf: session.csrf };
  });
}
