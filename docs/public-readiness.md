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

## 0.1.6 review — 20 December 2026

- Rechecked all 10 reachable commits and 196 unique blobs in the desktop history for private-key blocks, common token patterns, developer paths and private backend resource identifiers: no candidates in the checked text. This is a bounded check, not a guarantee that every possible secret is absent.
- The update backend and preserved old history remain separate. No backend credentials, database migrations, release-upload implementation or private keys are part of this desktop history. AGPL-3.0-only licensing and third-party notices remain included.
- npm audit of production and development dependencies reported zero known vulnerabilities. Cargo audit reported no known vulnerabilities and three maintenance warnings for the non-Mac file-dialog dependency chain (`zbus_names`, `zvariant`, `zvariant_derive`); no fixed upgrade was available in that advisory database.
- Eight Node tests and three Rust telemetry tests passed. Native Mac tests at 1180 and 720 pixels verified delayed toolbar interaction, formatting commands, nested menus, resizing, tab closing and separate telemetry consent/IPC.
- Native printing tests preserved two spreadsheet pages and three Word pages, rejected invalid binary input and created PDFKit print operations. Timings exclude the physical printer and visible dialog interaction; they are not a general performance guarantee.
- Usage/error reporting is separately opt-in and initially disabled. Only fixed bounded technical fields cross the native HTTPS client; document data and raw error strings are excluded. See PRIVACY.md for fields and retention.

Making the GitHub repository public remains a separate account-owner decision; this review does not change visibility.
