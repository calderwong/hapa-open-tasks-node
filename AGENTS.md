# Hapa Open Tasks Node Agent Guide

## Node Role

`hapa-open-tasks-node` is a local task-truth node for Hapa work. It stores append-only task events in Hypercore, projects queryable task state into SQLite, and exposes a local Kanban API/UI.

## Source Of Truth

- `README.md` defines the verified API, CLI, storage, auth, and known verification risk.
- `src/` owns the Fastify server, config, auth, event log, projection DB, Markdown preview, and CLI behavior.
- `web/index.html` is the local Kanban UI.
- `test/self_test.test.js` is the self-test harness.
- `SECURITY.md` defines publication secret checks.
- `.mind/Comms/` contains coordination notes for multi-agent work.

## Safe Edit Boundaries

- Keep write routes bearer-token protected and loopback-first.
- Do not commit `.node_token`, `.env`, Hypercore storage, SQLite projections, runtime files, self-test artifacts, or local task snapshots.
- Preserve append-only event semantics; task projection changes should be replayable from the log.
- Treat Markdown preview roots as a security boundary and keep path canonicalization strict.
- Preserve current known-risk notes until a current test proves them resolved.

## Hapa Connectivity

- Reads task JSON, status definitions, refs, configured Markdown roots, and local auth tokens.
- Produces task events, projected task state, runtime metadata, Kanban UI state, and self-test evidence.
- Related nodes: `.Overwatch`, `hapa-quest-keeper`, `hapa-overwatch-kanban`, `hapa-telemetry-node`, `hapa-agent-registry-node`, and Hapa wiki.
- Event/store snapshots belong in vault manifests before transfer; Git should hold source, docs, tests, and tiny fixtures.

## Verification

```bash
npm test
./hapa-open-tasks self-test
```

If the Markdown preview test fails, keep the repo in warning state and record the exact failure in the Quest board.
