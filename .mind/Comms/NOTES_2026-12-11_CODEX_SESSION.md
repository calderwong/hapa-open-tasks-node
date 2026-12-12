## Claim

Released. Codex updated Open Tasks local browser sessions and protected reads, with a 35 minute timebox. Reviewed shared grounding, Agent Start, Hapa Protocol Standards and the same-machine session contract against the repository root on gitlab-main at 9ca9492.

- src/auth.js, src/config.js, src/server.js, src/cli.js
- web/index.html, web/session.js
- test/self_test.test.js, test/session.test.js
- README.md, AGENTS.md, docs/INTERFACES.md, docs/FEATURE_PARITY.md, hapa-node.json

Scope is a local commit and isolated synthetic tests. No changes to a running service, GitHub, boards, existing tasks or operator credentials.

## Change and verification

- Commit 04cc47f protects the same task routes for integrations and the first-party UI. The session is bounded, browser mutations require CSRF and one typed pre-dispatch authorization failure can recover without replaying an uncertain write. Existing API consumers need bearer headers for reads.
- The local matrix follows the public guide at f4766ef with updated access boundaries. Keep this edition-specific guide separate from the implementation when reconciling repository history.
- Node 25.2.1, npm test passed six checks. The CLI entry through node hapa-open-tasks self-test passed its isolated integration check. Current Markdown preview and SQLite assertions passed. Staged diff and credential checks passed.
- The first sandboxed fixture did not yield a listener receipt. The approved ephemeral loopback run succeeded. The file-based runner starts one isolated child with a synthetic token and temporary storage. It stops and waits for that child and removes the temporary root. No active app was started or restarted.
- Browser-equivalent HTTP and injected transport checks cover session gates, expiry, coalesced retry and event effects. In a deployed browser, verify the configured literal loopback address, automatic connection after expiry and real task controls separately. No deployment, board publication or registration is implied.
