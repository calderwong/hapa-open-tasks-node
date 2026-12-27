# Hapa Open Tasks Node

<!-- HAPA_ECOSYSTEM_CONTEXT_START -->
## Hapa ecosystem context

Unless this repository explicitly declares a narrower, evidence-backed maturity for a particular capability, treat its Hapa-facing work as **First Pass / Prototype Stage**. Interfaces and workflows may change. There is no general promise of stability, compatibility, uptime, production support, or fitness for a particular use. A label such as **Core** describes current ecosystem importance, not production readiness; a declared release, verified state, MVP, scaffold, or archive status applies only to the named surface and supporting evidence.

Use Hapa as an artist kit. Apps and nodes are work surfaces or specialized paints; Cards and Decks are reusable swatches, recipes, constraints, and remembered techniques; agents are paintbrushes that apply and combine them; Hapa protocols keep the canvas attributable, bounded, and reversible. Start from the closest existing app, Card, agent pattern, or protocol as a **jump-off point**, adapt that pre-existing wisdom to the new problem, verify the result, and preserve source ownership, custody, licenses, attribution, and lineage.

Calder welcomes **for-profit and nonprofit teams and organizations** to suggest a clearly attributed ecosystem presence, service integration, public-interest pilot, connector, Card/Deck, agent route, or future decentralized-commerce experiment. This is an open invitation to explore, not a promise of partnership, acceptance, compatibility, decentralization, funding, commerce capability, or commercial outcome. Canonical guidance: `$HAPA_FRONT_DOOR_ROOT/docs/ECOSYSTEM_STAGE_AND_PARTICIPATION.md` ([public copy](https://github.com/calderwong/hapa/blob/main/docs/ECOSYSTEM_STAGE_AND_PARTICIPATION.md)).
<!-- HAPA_ECOSYSTEM_CONTEXT_END -->

[Interface coverage and verification](docs/FEATURE_PARITY.md)

Hapa Open Tasks Node is a local-first task coordination node for the Hapa.ai workspace. It provides a Fastify HTTP API, a browser Kanban UI, a small CLI, a Hypercore append-only event log, and a SQLite projection for queryable task state.

This README distinguishes verified repository facts from inferred ecosystem role. The runtime claims below are based on source review plus the smoke test listed in Verification; do not treat this node as production-deployed unless a current runtime file or launcher proves it is running.

## Verified repository facts

- Package name: `hapa-open-tasks-node` (`package.json`).
- Language/runtime: Node.js ESM, Node 18+ recommended.
- Entrypoints:
  - `npm start` -> `node src/server.js`
  - `npm test` -> `node --test`
  - `./hapa-open-tasks` -> imports `src/cli.js`
- HTTP server: Fastify in `src/server.js`.
- Web UI: `web/index.html`, served from `/`.
- Event log: Hypercore under `storage/hypercore` by default.
- Projection: SQLite database at `storage/open_tasks.db` by default.
- Runtime discovery file: `artifacts/runtime/open_tasks_node_runtime.json` by default.
- Self-test: `test/self_test.test.js`; writes JSON reports under `artifacts/self_test/`.
- Project-local coordination notes: `.mind/Comms/PROTOCOL.md` and `.mind/Comms/NOTES_2026-01-03_CASCADE.md`.

## Inferred Hapa ecosystem role

This node is the Hapa task-truth surface: it turns agent/human work into visible task state, status definitions, references, and append-only events. In the broader Hapa node ecosystem it is most closely related to:

- [[Nodes/Existing/hapa-open-tasks-node|Hapa wiki node profile]] in the global wiki.
- `${HAPA_SYSTEM_ROOT}/ops/overwatch/overwatch/SOURCE` as the documented default markdown root and operational status/index surface.
- Future/adjacent Hapa Telemetry, Agent Registry, and launcher surfaces that can discover or operate this node.

## Requirements

- Node.js 18+ with npm.
- macOS/Linux shell for the included CLI script.
- Local filesystem write access for token, runtime, storage, and self-test artifacts.

## Installation

```bash
cd ${HAPA_NODE_ROOT}
npm install
```

## Configuration

Environment variables read by `src/config.js`:

```bash
# Host and port
HAPA_OPEN_TASKS_HOST=127.0.0.1      # default loopback host
HAPA_OPEN_TASKS_PORT=8733           # default port; tests may set 0 for ephemeral

# Authentication
HAPA_OPEN_TASKS_TOKEN=<token>        # bearer token; if unset, .node_token is created/read

# Storage and discovery
HAPA_OPEN_TASKS_STORAGE_DIR=./storage
HAPA_OPEN_TASKS_DB_PATH=./storage/open_tasks.db
HAPA_OPEN_TASKS_RUNTIME_FILE=./artifacts/runtime/open_tasks_node_runtime.json

# Markdown preview allowlist; comma-separated absolute or relative roots
HAPA_OPEN_TASKS_MARKDOWN_ROOTS=${HAPA_SYSTEM_ROOT}/ops/overwatch/overwatch/SOURCE
```

Security defaults:

- Server binds to `127.0.0.1` by default.
- API reads and writes require `Authorization: Bearer <token>`. Health and the static UI remain public. The local browser uses a first-party session.
- The token is loaded from `HAPA_OPEN_TASKS_TOKEN` or persisted in `.node_token` with mode `0600` when auto-created.
- URL tokens are rejected. The old query-token setting no longer enables them. Use an authorization header for integrations.
- Markdown preview is restricted to configured roots and allowed text-like extensions.

### Browser and integration upgrade

Open the board at the configured literal loopback address, normally `http://127.0.0.1:8733/`. The page establishes its session automatically. It removes the former local-storage entry without reading it. A blocked session needs the exact loopback host and port. The browser never needs an API token.

Existing clients that read tasks, references, event history, capabilities or system state without a credential must switch to bearer headers. Check a rejected write against the current task before trying again after an uncertain result. See the [interface and recovery contract](docs/INTERFACES.md).

## Run commands

```bash
# Foreground server
npm start

# CLI help
node hapa-open-tasks --help

# Daemonized server through CLI
node hapa-open-tasks start --daemon

# Check daemon status
node hapa-open-tasks status

# Stop daemon tracked by the runtime file
node hapa-open-tasks stop

# Run the Node self-test harness
npm test
# or
node hapa-open-tasks self-test
```

`package.json` currently defines only `start` and `test` npm scripts; use the `./hapa-open-tasks` CLI for `status`, `stop`, and `self-test`.

## Data inputs and outputs

Inputs:

- HTTP JSON requests for tasks, status definitions, and refs.
- Optional Markdown/text file paths under `HAPA_OPEN_TASKS_MARKDOWN_ROOTS` for preview.
- A bearer header for API clients or a first-party session for the browser. Browser mutations also need CSRF protection.

Outputs/artifacts:

- Hypercore event log in `storage/hypercore`.
- SQLite projection in `storage/open_tasks.db`.
- Runtime discovery JSON in `artifacts/runtime/open_tasks_node_runtime.json`.
- Self-test JSON reports in `artifacts/self_test/`.
- `.node_token` for generated local auth token.

These runtime outputs are intentionally ignored by git.

## API surface

Public routes and local session setup

- `GET /` - static Kanban UI.
- `GET /health` - health JSON.
- `POST /v1/session/first-party` - same-origin browser session only.

Authenticated reads

- `GET /v1/capabilities` - service/API/storage metadata. `GET /capabilities` is an authenticated bearer alias for integrations.
- `GET /v1/system` - runtime counters and configured host/port.
- `GET /v1/events?since=0&limit=200` - projected event rows.
- `GET /v1/status-definitions` - workflow columns/statuses.
- `GET /v1/tasks` - list tasks; optional `status` and `kind` query filters.
- `GET /v1/tasks/:task_id` - fetch one task with refs.
- `GET /v1/markdown?path=<path>` - read allowed text/Markdown file.

Authenticated writes

- `POST /v1/status-definitions` - replace status definitions.
- `POST /v1/tasks` - create a task.
- `PATCH /v1/tasks/:task_id` - update kind/title/description/status.
- `POST /v1/tasks/:task_id/refs` - attach a reference.

No `DELETE /v1/tasks` route was observed during this documentation pass.

## Development and verification

```bash
npm test
```

The self-test starts the server on an ephemeral loopback port with temporary storage, checks health, verifies unauthenticated writes fail, creates/updates a task with bearer auth, adds a Markdown ref, checks Markdown preview, verifies `/v1/system`, and confirms SQLite projection state.

The [session suite](test/session.test.js) checks origin restrictions, expiry, CSRF, simultaneous recovery and the rejection of ambiguous retries. The isolated server fixture uses a browser-equivalent transport. A real browser walkthrough and live-service migration remain separate checks.

If behavior changes, update the affected fixtures and run `npm test`.

## Repository coordination

Follow `.mind/Comms/PROTOCOL.md` when multiple agents are working in this repository. In particular, claim hot files before touching server, database, auth, CLI, UI, or test logic. Documentation-only changes should still leave a short note in `.mind/Comms/` when useful.

## Global wiki links

- Main node profile: `${HAPA_SYSTEM_ROOT}/canon/wiki/hapa-worldbuilding-wiki/SOURCE/Nodes/Existing/hapa-open-tasks-node.md`
- Related operations page: `${HAPA_SYSTEM_ROOT}/canon/wiki/hapa-worldbuilding-wiki/SOURCE/Operations/Overwatch Node Registry and Status Board.md`

## License and attribution

[AGPL-3.0-or-later](LICENSE) with [additional terms](LICENSE-ADDITIONS.md): free to use, change and sell. Whoever passes on a changed version, or lets others use one over a network, gives them its source, and the line “Built on Hapa Open Tasks, from Hapa” stays. What was taken from here under MIT before December 27, 2026 stays MIT. Who made it, what is in it from others and what is not given: [NOTICE.md](NOTICE.md). Why this license: [Licenses and credit](https://github.com/calderwong/hapa/blob/main/docs/LICENSING.md).

Third-party dependencies keep their own licenses and notices as distributed by npm; do not remove or overwrite those notices.

Contributors may opt into Bananas work-contribution tracking for attribution. Bananas attribution is optional recognition/accounting metadata for contributed work; it does not change the license unless a separate written agreement says otherwise.

## Open risks / sharpening conditions

- `npm test` on 2026-05-31 passes the Markdown preview self-test, including temp-root path canonicalization on macOS.
- Runtime status should be verified from a live process or launcher before claiming the node is active in production.
- The local browser session trusts access to this machine and origin. It provides no independent per-user authorization. Keep the service on a trusted loopback host.
- Integration with Hapa Telemetry / Agent Registry is documented as an intended relationship unless a current registry entry is verified.

<!-- HAPA-README-SCREENSHOT-2026-05-22 -->

## Screenshot

![hapa-open-tasks-node UI screenshot](docs/assets/screenshots/readme-hapa-open-tasks-node.png)

Historical static smoke screenshot. The current interface has no token field.


<!-- HAPA-README-QUALITY-PASS-2026-05-22 -->

## Hapa ecosystem context

<p>
  <img src="docs/assets/hapa-ecosystem-context/overview.jpg" alt="Hapa ecosystem context visual showing modular nodes, human and AI-agent interfaces, Hapa Cards, avatar-agents, Second Brain, and wiki enrichment loop" width="100%">
</p>

### Shared ecosystem pattern

Hapa is built as a constellation of modular nodes. Each node owns a focused capability, but participates in a shared protocol for provenance, handoff, cards, memory, and operations.

Every node is designed for both human operators and AI agents. The target contract is three surfaces: a UI for direct human review/control, an API for node-to-node and agent calls, and a CLI for scripted runs, audits, and handoffs. Individual repos may be at different maturity levels, but the public contract is that humans and agents can inspect, operate, and verify the node.

Hapa nodes power AI agents and avatar-agents that build new nodes and enhance existing ones. As work moves through the ecosystem, it is mined for utility, wisdom, and repeatable logic, then distilled into Hapa Cards: portable packets of skills, context, memories, and operational patterns.

Humans and AIs use Hapa Cards to discuss, ideate, prototype, and deploy increasingly complex workflows through a playable, card-collecting mechanic. Collaboration history, skills, work artifacts, and canonical decisions are stored in [hapa-second-brain](https://github.com/calderwong/hapa-second-brain), enriched into [Hapa Worldbuilding Wiki](https://github.com/calderwong/hapa-worldbuilding-wiki) entries, and converted back into cards. Avatar-agents can also be combined or specialized into purpose-built identities with their own storage, lore, canon, card decks, skills, and protocols.

### Purpose

Local task-management and Kanban node for Hapa operational work, cross-agent TODOs, and status tracking.

### Current status

- Status: **active task node**.
- Local source root: `${HAPA_NODE_ROOT}`.
- This README is intended to be useful to both human operators and future agents: it should explain what the node is for, what it consumes, what it emits, how it connects to other Hapa nodes, and what should stay out of git.

### Inputs

- Task titles, descriptions, status changes, agent claims, and filters

### Outputs

- Task board state, task events, SQLite/Hypercore projections, and task API responses

### Interfaces

- Fastify/Node API
- Browser Kanban UI
- Hypercore log and SQLite projection

### Related Hapa nodes

- [Hapa AG / Dev Proto](https://github.com/calderwong/hapa-dev-proto-private) — Primary local-first app; many nodes feed it cards, assets, chat, debug, or projection data.
- [Hapa Worldbuilding Wiki](https://github.com/calderwong/hapa-worldbuilding-wiki) — Canonical Markdown graph for lore, nodes, names, cards, systems, and provenance.
- [Overwatch](https://github.com/calderwong/overwatch) — Operations map: inventory, source index, task inbox, protocols, and runbooks.
- [Hapa Telemetry Node](https://github.com/calderwong/hapa-telemetry-node) — Discovery/monitoring hub for node health, capabilities, launchers, and relationships.
- [Hapa Keys Node](https://github.com/calderwong/hapa-keys-node) — Local key vault used by authenticated nodes and tools.
- [Hapa Lore Node](https://github.com/calderwong/hapa-lore-node) — Chronicle/canon service for daily progress, lore, and searchable wisdom.
- [Hapa Anvil Node](https://github.com/calderwong/hapa-anvil-node) — Card standardization/evaluation/forge node for turning raw card ideas into usable artifacts.
- [Hapa Janus World Node](https://github.com/calderwong/hapa-janus-world-node) — World-state truth kernel and event tape for Janus/desktop simulation work.
- [Hapa MLX Station](https://github.com/calderwong/hapa-mlx-station) — Apple Silicon media-generation station that produces visual/audio assets for cards, wiki, and production runs.
- [Hapa Lance Node](https://github.com/calderwong/hapa-lance-node) — Local indexing/projection layer for cards, wiki chunks, embeddings, and multimodal records.

### Operating contract

- Treat generated media, local databases, model weights, dependency folders, build outputs, app bundles, and secrets as runtime artifacts unless this README explicitly says otherwise.
- Prefer loopback/local operation first; expose network services only with explicit auth and operator intent.
- When this node produces artifacts for another node, record enough provenance for the receiving node or wiki page to recover the source path, command, prompt, or API request.
- Keep `README.md`, `LICENSE`, `NOTICE.md` where applicable, and repo-local screenshots current as the node evolves.

<!-- HAPA_NODE_ATLAS_DEMO:START -->
## See It In Action

<a href="https://calderwong.github.io/hapa-node-atlas/">
  <img src="https://calderwong.github.io/hapa-node-atlas/assets/atalas-hero-loop-poster.jpg" alt="Hapa Node Atlas live demo" width="360">
</a>

[Open the Hapa Node Atlas demo](https://calderwong.github.io/hapa-node-atlas/)
<!-- HAPA_NODE_ATLAS_DEMO:END -->

See the [interface contract](docs/INTERFACES.md) for local setup and behavior.
