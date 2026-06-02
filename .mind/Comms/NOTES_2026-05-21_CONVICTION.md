# NOTES — 2026-05-21 — CONVICTION — Hapa Open Tasks Node

## Claim

Status: Released.

Scope: documentation/licensing sweep only. No hot implementation files changed.

Files changed:

- `README.md`
- `CAMPFIRE.md`
- `LICENSE`
- `package.json`
- `package-lock.json`
- `${HAPA_SYSTEM_ROOT}/canon/wiki/hapa-worldbuilding-wiki/SOURCE/Nodes/Existing/hapa-open-tasks-node.md`

## Changelog

- Rewrote README to separate verified repo facts from inferred Hapa role.
- Corrected command docs: npm scripts are `start` and `test`; daemon/status/stop/self-test are CLI commands via `./hapa-open-tasks`.
- Corrected API docs to observed routes in `src/server.js`, including `/v1/status-definitions`, `PATCH /v1/tasks/:task_id`, `/v1/events`, `/v1/system`, and `/v1/markdown`.
- Added CAMPFIRE summary for Hapa agents.
- Added project MIT license under Hapa.ai / Calder Wong and optional Bananas attribution language.
- Added `license: MIT` to package metadata.
- Updated the global Hapa wiki node profile with provenance and sweep changes.

## Verification

- `npm test` ran after the docs/license edits and failed 0/1 tests.
- Failure: `test/self_test.test.js:229` expected Markdown preview HTTP 200 but received 400 after adding a ref to a temporary Markdown file.
- Smoke progress before failure: server started, `/health` passed, unauthenticated write rejected, authenticated task create/update passed, ref add passed.
- Open risk: this appears related to Markdown preview path allowlisting/canonicalization in the self-test path; it was not fixed in this docs/license sweep.
