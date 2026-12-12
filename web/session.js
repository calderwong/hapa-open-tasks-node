// A session cookie stays HttpOnly. Only the CSRF value lives in this closure.
// Multiple initial reads and simultaneous expiry responses share one bootstrap.
export function createTaskClient(request = fetch) {
  const local = { mode: 'same-origin', credentials: 'same-origin', redirect: 'error', cache: 'no-store' };
  let session;
  let pending;

  async function establish() {
    const response = await request('/v1/session/first-party', {
      ...local,
      method: 'POST',
      headers: { 'X-Hapa-Intent': 'first-party-session' }
    });
    if (!response.ok) throw new Error('Open the board on its configured loopback address and refresh.');
    const value = await response.json();
    if (!value.ok || !value.csrf || typeof value.csrf !== 'string') throw new Error('Session unavailable.');
    session = { csrf: value.csrf };
    return session;
  }

  function current() {
    if (session) return session;
    if (!pending) pending = establish().finally(() => { pending = undefined; });
    return pending;
  }

  return async function api(path, { method = 'GET', json } = {}) {
    const body = json === undefined ? undefined : JSON.stringify(json);
    for (let attempt = 0; attempt <= 1; attempt++) {
      const active = await current();
      const headers = { 'X-Hapa-Intent': 'open-tasks-ui' };
      if (method !== 'GET') headers['X-Hapa-CSRF'] = active.csrf;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const response = await request(path, { ...local, method, headers, body });
      const value = await response.json();
      if (response.ok) return value;
      if (response.status === 401 && value.error === 'SESSION_REQUIRED' && value.dispatched === false) {
        // A late 401 from another request must not invalidate a renewed session.
        if (session === active) session = undefined;
        if (attempt === 0) continue;
      }
      if (response.status === 403 && value.error === 'CSRF_REQUIRED' && session === active) {
        // Another tab may have replaced the cookie. A manual refresh can
        // resume that session, but this mutation is never retried.
        session = undefined;
      }
      throw new Error(value.error || `HTTP ${response.status}`);
    }
  };
}
