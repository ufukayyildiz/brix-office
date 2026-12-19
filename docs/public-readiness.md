# Public-source readiness

Prepared on 20 December 2026. This independent desktop-only history contains the Tauri/Rust app, its UI, sanitized test fixtures, packaging helpers, documentation and third-party license notices.

- The former mixed development history is preserved separately and is not an ancestor of this clean source history.
- Worker implementation, backend resource configuration, production publishing and release receipts are maintained outside this app repository.
- Tracked text and commit content were checked for private-key blocks, common access-token patterns, developer-local absolute paths and backend resource identifiers; no matches were found in the checked content. Automated scans do not prove that all possible secrets are absent.
- No certificate/private-key bundles, environment credential files or absolute filesystem symlinks are tracked.
- The fixed HTTPS update origin and Ed25519 public verification key are intentionally public.
- App unit tests: eight passed. Production web build and macOS Rust check passed. npm audit reported zero known vulnerabilities for the installed dependency graph.
- Published 0.1.1 remains immutable and available through the release service. This source-layout split does not replace the installed app, signing key, update origin, D1 database or R2 bucket.
- Future signed releases are published from the private distribution repository. A source push here runs source checks only.

Runtime and format limits remain those in README.md and SECURITY.md. The privacy and compatibility text does not promise complete Microsoft Office fidelity, universal OS support or a vulnerability-free application.

The first release from this clean source layout is 0.1.2. Its corresponding source archive contains this desktop project only.
