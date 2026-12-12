# Open Tasks interfaces

The [CLI](../src/cli.js) manages the service through `./hapa-open-tasks`. It has no per-task editing commands. The [browser board](../web/index.html) sends requests to the [server](../src/server.js). Keep the listener on trusted loopback. Reads can expose task contents without credentials. The UI accepts a write token and can retain it in browser local storage. Automatic first-party login remains a gap. Keep startup output private.

| Capability | API | CLI | UI | Data source | Auth | Verification | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Check availability | `GET /health`, `GET /v1/capabilities` | `status` checks local runtime state | Refresh | Process, settings and HTTP service | Public HTTP reads | Compare the local process address with the health result. Verify the board loads separately. | partial |
| Read tasks | `GET /v1/tasks`, `GET /v1/tasks/:task_id` | No task lookup command | Board and Details | SQLite projection of Hypercore task events | Public HTTP reads | Match the selected task ID and status across the list and detail response. | partial |
| Change a task | `POST /v1/tasks`, `PATCH /v1/tasks/:task_id` | `self-test` exercises fixtures only | New Task and Save | Append-only task log and projection | Bearer and board write authority | Use the [isolated test](../test/self_test.test.js) for rejected writes and authorized create/update checks. | partial |
| Inspect history | `GET /v1/events` | No event listing command | No raw event view confirmed | Projected events ordered by sequence | Public HTTP read | Match a fixture update to its event ID. The `since` boundary is inclusive. | partial |
| Maintain statuses | `GET /v1/status-definitions`, `POST /v1/status-definitions` | No dedicated command | Edit Statuses | Status definitions and their changes | Public read, bearer for writes | Compare keys and labels on refresh. Use isolated storage for edits. | partial |
| Attach a reference | `POST /v1/tasks/:task_id/refs`, `GET /v1/markdown` | `self-test` includes a reference | Add reference and Markdown preview | Task reference and allowed Markdown roots | Bearer for writes, allowed roots limit reads | Check a fixture reference and its preview against the same file. | partial |
