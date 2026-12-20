# Brix Office

**A lightweight desktop editor for Word documents, Excel spreadsheets and text files.**

Open a file, make your changes and save it locally. Brix Office combines Tauri 2, Rust and BYM Office in a compact native-webview app, with English and Turkish interfaces.

[Download for macOS](https://brixyazilim.com/tools/brix-office/en) · [Screenshots and features](https://brixyazilim.com/tools/brix-office/en#office-downloads) · [Türkçe](README.tr.md) · [Privacy](https://brixyazilim.com/tools/brix-office/privacy/en) · [Support](https://brixyazilim.com/tools/brix-office/support/en)

![Brix Office Word editor on macOS](docs/images/word.png)

## What you can do

- **Word:** open, edit and save DOCX documents with the editor’s formatting controls.
- **Excel:** open and save XLSX workbooks, edit cells and formulas, and calculate results.
- **Older files:** import DOC, RTF and XLS into new DOCX/XLSX copies while keeping the original.
- **Text:** edit TXT and Markdown, preserving UTF-8, UTF-8 BOM and BOM-marked UTF-16 encodings.
- **Stay organized:** work in document tabs, use Save/Save as and standard keyboard shortcuts.
- **Stay local:** no account, document upload, remote editing service or document-content telemetry.
- **Stay current:** signed in-app updates, checked automatically at launch and every 12 hours while running.
- **Optional diagnostics:** separate usage/error settings are off by default. Only fixed technical fields are sent; see [Privacy](PRIVACY.md).

The modern edition does not bundle Chromium, Node.js or the LibreOffice WebAssembly runtime. No RAM, battery or performance comparison with other office suites is claimed.

![Brix Office spreadsheet editor on macOS](docs/images/spreadsheet.png)

## Downloads and compatibility

The download page reads current release metadata from the release service. **macOS 13 or later on Apple Silicon** is the verified distribution. The DMG is Developer ID signed, Apple notarized and stapled. Drag the app into Applications for the first install; subsequent updates download automatically inside the app. With no documents open, the update installs and the app restarts automatically. While documents are open it waits, and also installs on normal quit. Unsaved work is never closed automatically.

Intel Mac, Windows and Linux production downloads are not available yet. Cross-platform source checks do not establish runtime support. A Mac App Store edition has not been published.

**Keep the originals of older or complex files.** DOC/RTF/XLS conversion can change formatting and omit advanced features. Complete fidelity for every Microsoft Office version or feature is not guaranteed. Macros are never executed. ODT, ODS and XLSB are not supported. The file limit is 128 MB, and unsaved-document recovery is not available.

## Build locally

Requires Node.js >=22.12, Rust stable and the platform’s [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
npm ci
npm run macos:updater:prepare # macOS only; verifies the pinned Sparkle distribution
npm test
npm run build
npm run app:build -- --bundles app -- --locked
```

The macOS minimum is 13.0. Build output is isolated in `.build-target/`. The app UI and document engine are bundled locally; the editor engine loads only when needed.

The Codex Run action uses `./script/build_and_run.sh`. Native Mac round-trip tests use disposable fixture files opened through macOS, edit them in the real WKWebView, save through Rust, and reopen the result using independent Word/Excel readers:

```sh
VITE_NATIVE_SMOKE=1 npm run app:build -- --debug --bundles app -- --locked
npm run test:mac
```

Native test hooks are debug-only. Production builds reject `VITE_NATIVE_SMOKE=1`. Current verification covers DOCX, DOC, RTF, XLS, XLSX, UTF-8/UTF-16, language switching and creating/closing documents. An isolated signed test copy checks the live service at launch, downloads and stages an update while an unsaved document stays open, then installs and relaunches when that document is closed. `npm run test:mac:updates` exercises this flow without manually checking or quitting.

## Signing and distribution

The public source tree contains the desktop app, tests and local packaging scripts. Worker implementation, Cloudflare deployment configuration, release publishing and production release receipts are maintained separately. This app repository does not deploy a Worker or publish to R2 on a source push.

macOS signing requires your own authorized Developer ID identity and notarization credentials. Secrets stay in Keychain or protected CI secret storage. Never commit certificates with private keys, `.p12`, `.p8`, signing secrets, Cloudflare credentials or personal documents.

The updater’s HTTPS origin and Ed25519 **public** key are intentionally embedded in the app. They are public verification material, not publishing credentials. Published release artifacts are immutable; build a new version rather than replacing an existing release.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) for changes and checks. Report security issues privately using [SECURITY.md](SECURITY.md); do not post passwords, real documents or unpatched vulnerabilities in public issues.

Brix Office is **AGPL-3.0-only**. BYM Office is MIT; Sparkle and bundled fonts retain their own licenses. See [LICENSE](LICENSE) and [third-party notices](public/licenses/NOTICE.txt). Corresponding source is available with each published release. Brix Office is an independent project, not affiliated with or endorsed by Microsoft.
