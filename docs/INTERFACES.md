# Hapa Open Tasks Node Interfaces

Default loopback URL: `http://127.0.0.1:8733`. The node keeps task events
append-only in Hypercore and derives queryable task state in SQLite.

| Surface | Entry | Contract |
| --- | --- | --- |
| API | `/health`, `/v1/capabilities`, `/v1/system`, `/v1/tasks`, `/v1/events`, `/v1/markdown` | Reads are local-first; task/status/ref writes require bearer authorization. |
| CLI | `node hapa-open-tasks start|stop|status|self-test` | Lifecycle and isolated verification. |
| UI | `/` → `web/index.html` | Local Kanban board and task inspection. |

`npm test` or `node hapa-open-tasks self-test` runs an isolated loopback test with
temporary storage, health/auth/task/ref/Markdown-preview checks, and projection
verification. Keep runtime token, event, SQLite, and artifact files out of Git.
