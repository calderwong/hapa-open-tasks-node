# Open Tasks interfaces

The [CLI](../src/cli.js) manages lifecycle and runs an isolated fixture. The [board](../web/index.html) and [API](../src/server.js) share the task log and projection. Use `node hapa-open-tasks` for CLI commands. Keep the service on trusted loopback and follow the [access and recovery contract](INTERFACES.md).

`Bearer` means an integration credential in the authorization header. `Session` means a bounded first-party HttpOnly cookie. Browser writes also require CSRF protection. The [fixture](../test/self_test.test.js) checks both paths against a disposable service with synthetic records. It uses a simulated browser transport. Interactive browser behavior and live client migration remain unverified.

| Capability | API | CLI | UI | Data source | Auth | Verification | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Check availability | `GET /health`, `GET /v1/capabilities` | `status` checks local runtime state | Refresh | Process, settings and HTTP service | Public health, bearer or session for capabilities | Compare the local process address with the health result. Verify the board loads separately. | partial |
| Establish a session | `POST /v1/session/first-party` | No session required for the local lifecycle CLI | Automatic on first request | In-memory session map | Same-origin loopback, explicit first-party intent | [Session tests](../test/session.test.js) check gates, expiry and one safe retry. | partial |
| Read tasks | `GET /v1/tasks`, `GET /v1/tasks/:task_id` | No task lookup command | Board and Details | SQLite projection of Hypercore task events | Bearer or session | Match the selected task ID and status across the list and detail response. | partial |
| Change a task | `POST /v1/tasks`, `PATCH /v1/tasks/:task_id` | `self-test` exercises fixtures only | New Task and Save | Append-only task log and projection | Bearer or session with CSRF, plus write authority | Use the [isolated test](../test/self_test.test.js) for rejected writes and authorized create/update checks. | partial |
| Inspect history | `GET /v1/events` | No event listing command | No raw event view confirmed | Projected events ordered by sequence | Bearer or session | Match a fixture update to its event ID. The `since` boundary is inclusive. | partial |
| Maintain statuses | `GET /v1/status-definitions`, `POST /v1/status-definitions` | No dedicated command | Edit Statuses | Status definitions and their changes | Bearer or session, CSRF on browser writes | Compare keys and labels on refresh. Use isolated storage for edits. | partial |
| Attach a reference | `POST /v1/tasks/:task_id/refs`, `GET /v1/markdown` | `self-test` includes a reference | Add reference and Markdown preview | Task reference and allowed Markdown roots | Bearer or session, CSRF on browser writes and restricted preview roots | Check a fixture reference and its preview against the same file. | partial |
