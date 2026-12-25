# Hapa Open Tasks Node Agent Guide

<!-- HAPA_ECOSYSTEM_AGENT_CONTEXT_START -->
## Ecosystem stage and claim discipline

- Treat this repository's Hapa-facing work as **First Pass / Prototype Stage** unless the owning docs explicitly declare a narrower, evidence-backed maturity for the capability in scope. Never imply a general stability, compatibility, availability, support, or production-readiness guarantee.
- `Core` means important to current ecosystem operation, not production-ready. Preserve explicit local states such as released, verified, MVP, scaffold, deprecated, or archive/reference, and keep each claim bounded to its evidence.
- Use Hapa as an artist kit: apps/nodes are work surfaces or specialized paints, Cards/Decks are reusable swatches and recipes, agents are paintbrushes, and protocols keep the canvas attributable and reversible. Begin from the nearest existing app, Card, agent pattern, or protocol as a jump-off point; inspect it, adapt it, verify it, and write useful evidence back.
- Preserve origin ownership, custody, authority, privacy, licenses, upstream attribution, and lineage. Hapa presence or integration never transfers upstream ownership.
- The open invite to for-profit and nonprofit teams is exploratory. Do not imply partnership, endorsement, acceptance, compatibility, decentralization, funding, nonprofit status, commerce capability, or commercial terms without separate evidence and explicit human approval.
- Canonical guidance: `$HAPA_FRONT_DOOR_ROOT/docs/ECOSYSTEM_STAGE_AND_PARTICIPATION.md` ([public copy](https://github.com/calderwong/hapa/blob/main/docs/ECOSYSTEM_STAGE_AND_PARTICIPATION.md)).
<!-- HAPA_ECOSYSTEM_AGENT_CONTEXT_END -->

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

- Keep health and the static shell public. Require bearer headers on protected API calls. The local browser uses a bounded, same-origin HttpOnly session and CSRF protection on writes. See [the access contract](docs/INTERFACES.md).
- Never place credentials in URLs, logs, runtime receipts, HTML or browser storage. Keep typed session rejection before task dispatch. Never replay an uncertain mutation.
- Test against synthetic storage. Preserve existing clients by documenting the private read migration. Do not restart a running node for a source check.
- Do not commit `.node_token`, `.env`, Hypercore storage, SQLite projections, runtime files, self-test artifacts, or local task snapshots.
- Preserve append-only event semantics; task projection changes should be replayable from the log.
- Treat Markdown preview roots as a security boundary and keep path canonicalization strict.
- Preserve current known-risk notes until a current test proves them resolved.

## Hapa Connectivity

- Reads task JSON, status definitions, refs, configured Markdown roots, and local auth tokens.
- Produces task events, projected task state, runtime metadata, Kanban UI state, and self-test evidence.
- Related nodes: `.Overwatch`, `hapa-quest-keeper`, `hapa-overwatch-kanban`, `hapa-telemetry-node`, `hapa-agent-registry-node`, and Hapa wiki.
- Event/store snapshots belong in vault manifests before transfer; Git should hold source, docs, tests, and tiny fixtures.

## Completion Commit Protocol

- A source or documentation task is not complete until its intended changes are verified and recorded in a focused commit.
- Before committing, inspect the worktree and staged diff, then stage only the files intended for the task.
- Never commit credentials, runtime databases, logs, generated media, build outputs, private payloads, or workstation-specific absolute paths.
- Use a focused commit message, preserve the repository's configured identity, and never rewrite global Git identity settings.
- Push what you commit, at once. Code and documentation always sync to this repository's home on GitHub, public or private, and nobody asks Calder about it. Data that a running copy made follows `.hapa/sync.json`; without a rule it stays. Keys never go. Never force. The rule: [Code, documentation and data](https://github.com/calderwong/hapa/blob/main/docs/CODE_DOCS_AND_DATA.md).
- If required verification fails, the task is not complete: keep the failure visible and report the blocker.

## Verification

```bash
npm test
node hapa-open-tasks self-test
```

If the Markdown preview test fails, keep the repo in warning state and record the exact failure in the Quest board.


## New Application Build Gate

Whenever an agent picks up, resumes, or receives a handoff for a new application build task, it MUST complete this gate before implementation:

1. Re-read `$HAPA_FRONT_DOOR_ROOT/docs/HAPA_PROTOCOL_STANDARDS.md` on every pickup, resume, or handoff; a prior task review does not carry forward.
2. Confirm the intended app root and repository boundary. Every new standalone app MUST be initialized as its own Git repository before implementation files are created. If the app intentionally belongs in a monorepo, verify that the app path is tracked by that repository before implementation; do not create an accidental nested repository.
3. Inspect `git status --short --branch`, then establish or update the app README and `AGENTS.md` so Hapa standards remain visible inside the repository.
4. Record the standards review and verified repository root in the task, handoff, session note, or append-only board evidence.
