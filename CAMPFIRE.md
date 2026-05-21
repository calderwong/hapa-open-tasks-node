# CAMPFIRE — Hapa Open Tasks Node

## Campfire role

Hapa Open Tasks Node is the local task-truth campfire for Hapa.ai agents and humans. It gives work a visible board, an append-only event trail, and concrete references back to Markdown evidence.

## Current verified state

- Node.js package: `hapa-open-tasks-node`.
- Server: `src/server.js` using Fastify.
- UI: `web/index.html`, served at `/`.
- API: `/health`, `/v1/capabilities`, `/v1/system`, `/v1/events`, `/v1/status-definitions`, `/v1/tasks`, `/v1/markdown`.
- Persistence: Hypercore event log plus SQLite projection.
- Default local port: `127.0.0.1:8733`.
- Write auth: bearer token from `HAPA_OPEN_TASKS_TOKEN` or `.node_token`.
- Test harness: `npm test` / `./hapa-open-tasks self-test`.

## Inputs

- Agent/human task JSON through the HTTP API.
- Status definitions for workflow columns.
- Markdown/text references from configured allowlisted roots, defaulting to `/Users/calderwong/Desktop/.Overwatch`.

## Outputs

- Hypercore event log in `storage/hypercore`.
- SQLite projection in `storage/open_tasks.db`.
- Runtime discovery file in `artifacts/runtime/open_tasks_node_runtime.json`.
- Self-test reports in `artifacts/self_test/`.
- Human-readable Kanban UI in the browser.

## Ecosystem links

- Global wiki node profile: [[Nodes/Existing/hapa-open-tasks-node|hapa-open-tasks-node]]
- Operations registry context: [[Operations/Overwatch Node Registry and Status Board]]
- Repo path: `/Users/calderwong/Desktop/hapa-open-tasks-node`
- Overwatch path: `/Users/calderwong/Desktop/.Overwatch`

## Bananas attribution option

Contributors may opt into Bananas work-contribution tracking for attribution. Bananas tracking is optional recognition/accounting metadata and does not replace project-level licensing or third-party notices.

## License stance

Project-level license is MIT under Hapa.ai / Calder Wong. Third-party dependency license notices are preserved in their upstream packages and must not be removed.

## Sharpening conditions

Update this campfire when:

- A current live launcher/telemetry registration is verified.
- The public-read/write-auth boundary changes.
- Task schemas, status semantics, or Markdown preview rules change.
- Bananas contribution metadata becomes a machine-readable file or service.
