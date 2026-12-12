# Hapa Open Tasks Node interfaces

The [Fastify service](../src/server.js) stores append-only task events in Hypercore and projects queryable state into SQLite. The operator UI normally opens at `http://127.0.0.1:8733/`. Keep this installation on a trusted machine. Anyone who can open that local page can use the board.

| Surface | Entry | Access |
| --- | --- | --- |
| Browser | [Board](../web/index.html) and [session client](../web/session.js) | Automatic first-party session. Mutations also require CSRF protection. |
| API | `GET /health` and the static shell | Public availability and assets only. |
| API | `GET /capabilities`, protected `/v1/` routes | Send a bearer in the authorization header for integrations. No URL credentials. |
| CLI | `node hapa-open-tasks` | Local lifecycle commands and isolated self-test. No per-task editing commands. |

See [capabilities and verification coverage](FEATURE_PARITY.md) for individual task operations.

## Browser session

1. The page sends an empty `POST /v1/session/first-party` with `X-Hapa-Intent: first-party-session`. The [access gate](../src/auth.js) checks the literal loopback bind and socket, exact Host and Origin including any nondefault port, and `Sec-Fetch-Site: same-origin`. A hostname alias or wildcard bind cannot establish a session.
2. The server issues or resumes a port-named, HttpOnly, SameSite=Strict cookie under `/v1`. The session has a fixed 15-minute lifetime. Each process retains at most 64 sessions. A server restart invalidates them. The anti-forgery value is held only in page memory and grants no access by itself.
3. Browser requests use `X-Hapa-Intent: open-tasks-ui`. The browser can omit Origin on same-origin reads. Mutations require the matching Origin, cookie and `X-Hapa-CSRF` value. No bearer is sent to page code.
4. Concurrent requests share one bootstrap. Only a 401 with `SESSION_REQUIRED` and `dispatched: false` can cause a single retry. After an ambiguous result, network error, server failure or second rejection, inspect the task or event history before considering another write. For a CSRF rejection after another tab renewed the cookie, use Refresh.

## Migration and verification

Clients previously reading task data anonymously must configure a bearer header. Query-string credentials are rejected even if the legacy option is set. Startup no longer prints the token. Never copy credentials into the board.

Run `npm test` for the [access and retry cases](../test/session.test.js) and [isolated integration fixture](../test/self_test.test.js). The latter also runs through `node hapa-open-tasks self-test`. It starts a disposable loopback child with temporary storage, checks bearer and simulated first-party requests, confirms a rejected write appends no event, then checks Markdown preview and SQLite state. The fixture does not establish real browser usability, desktop integration or deployment. Keep credentials, reports, database files and event history outside Git.
