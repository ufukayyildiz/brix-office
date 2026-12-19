# Contributing

Keep changes focused on local Word, Excel and text editing. Describe the user-visible behavior, platform, file type and verification. Add a regression test when fixing meaningful data-handling behavior; use sanitized fixtures and retain their origin/license. Never add personal documents or credentials.

Run `npm ci`, `npm test` and `npm run build`. Native changes also require the platform’s Rust/Tauri checks. On macOS, prepare the pinned Sparkle framework before building. The native round-trip harness is described in README.md. Report unverified operating-system or file-format behavior honestly.

Use the private reporting process in SECURITY.md for vulnerabilities. Contribution does not grant access to production release infrastructure. Changes must be compatible with this project’s AGPL-3.0-only license and preserve third-party notices.
