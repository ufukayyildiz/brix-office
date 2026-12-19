# Security Policy

Security fixes target the latest stable release, currently **0.1.3**. Apple Silicon macOS is the verified distribution. Intel, Windows and Linux need separate runtime verification; an App Store edition has not been published.

## Report privately

Email [ufuk@brix.tr](mailto:ufuk@brix.tr) with the subject `Brix Office security report`. Turkish and English reports are welcome. Include the app/OS versions, affected component, impact, source locations and minimal steps using sanitized files and systems you control. Never send real confidential documents, document passwords, credentials, private keys or other people’s data. Do not publish an unpatched vulnerability in a public issue.

The maintainer aims to acknowledge reports within seven business days and give a status update within 30 days; these are targets, not guaranteed deadlines. Disclosure and reporter credit are coordinated with the reporter. There is no paid bug bounty.

## Boundaries

- The document UI is local; remote websites must not obtain Tauri IPC or filesystem permissions.
- The document engine’s external network requests are blocked by the Content Security Policy. No remote editing, collaboration connection, document upload or content telemetry is configured.
- The macOS app uses App Sandbox and Hardened Runtime. Document writes use user-selected file access and coordinated replacement. Saving over a document changed by another app is refused.
- Macros never execute. Older DOC/RTF/XLS formats are converted to new copies; unsupported features may change. Do not infer parser security or complete format fidelity from a successful sample test.
- The native updater contacts the fixed HTTPS release origin, verifies the pinned Ed25519 public key and installs Developer ID signed, notarized apps. Credentials and private signing keys belong outside the app source tree.
- Backend code, Cloudflare resource configuration, publishing scripts and production receipts are maintained in a separate private repository. The desktop repository’s CI does not deploy that backend.

Test only installations, accounts and files you own or are explicitly authorized to assess. Do not perform denial-of-service testing or unsolicited testing against the live release service or third-party systems. These controls are not a guarantee that the app or its dependencies are free of vulnerabilities.
