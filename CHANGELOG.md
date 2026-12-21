# Changelog

## 0.1.8 — 2026-12-21

- Add normal size, fit all columns, and fit to one page scaling options to spreadsheet print preview in English and Turkish.
- Share worksheet page setup with PDF export and native printing, including workbook scope and XLSX persistence. The existing spreadsheet engine's scaling limits still apply.
- Verify a 24-column, 200-row worksheet in macOS WebKit: 15 pages at normal size, two pages with all columns together, and one page in preview, PDF and native print preparation when fitted to a single page.

## 0.1.7 — 2026-12-21

- Always ask where to save an exported PDF using the native save panel. Show the selected path only after the write succeeds; report cancellation without changing the source document.
- Add the macOS sandbox printing entitlement so the system print panel opens from Word, Excel and spreadsheet print preview.
- Keep PDF/print preparation progress separate from save completion. Report unsupported exports instead of entering the blocked web printing fallback.
- Verify real native save/print panels with disposable Word and Excel documents, plus save cancellation and invalid-input rejection. Check the printing entitlement on both release artifacts.

## 0.1.6 — 2026-12-20

- Keep the toolbar arrow list open while choosing commands, including delayed interaction and engine layout updates.
- Prepare document PDFs in memory and use the native macOS print dialog, with visible progress and a fallback for unsupported exports.
- Add separate, initially disabled usage and error reporting choices. Send only bounded version/platform counters and predefined error codes; never document contents, paths, formulas, passwords or raw errors.
- Document telemetry fields, retention, consent and limitations in English and Turkish privacy notices.

## 0.1.5 — 2026-12-20

- Enable automatic checking and downloading at every launch and retain the 12-hour schedule, including installations with older disabled defaults.
- Silently install and relaunch when the workspace is empty; defer while documents are open and retain normal install-on-quit behavior.
- Verify idle readiness against native document ownership and preserve the existing unsaved-document quit guard.
- Show automatic update progress in Turkish and English settings.
- Add an isolated signed Mac integration test that checks, downloads, defers for an unsaved document and installs without manual update or quit calls.

## 0.1.4 — 2026-12-20

- Keep Word and Excel formatting tools within the window; move overflow into a right-side arrow list with icons and localized labels.
- Preserve original engine commands, select controls and nested color menus.
- Restore tools to the row when the window grows; support keyboard navigation, Escape and outside dismissal.
- Verify real formatting, font-size changes, nested menus, resizing and scrollable keyboard access in native macOS WebKit.

## 0.1.3 — 2026-12-20

- Restyle document tabs with file-type icons, a clearer active state, separate unsaved indicators and fixed 28px close targets.
- Keep tab buttons stable during editing and preserve keyboard focus.
- Close to the adjacent document, preserve the active editor when closing a background tab, and retain unsaved content when cancellation is selected.
- Add arrow/Home/End navigation, tab/panel associations and isolated native tab tests at 1180px and 720px.

## 0.1.2 — 2026-12-20

- Prepare an independent desktop-only source history with English/Turkish documentation, security reporting and contribution guidance.
- Keep release service, D1/R2 configuration and publishing in the separate private update repository.
- Isolate macOS build output and scope the non-Mac save dependency to its actual platforms.
- Preserve the existing update origin, verification key and signed automatic update behavior.

## 0.1.1 — 2026-12-20

- Modern local Word, Excel and text editor with Turkish and English interfaces.
- Native Mac editing and save checks for DOCX, DOC, RTF, XLS, XLSX, UTF-8 and UTF-16.
- Developer ID signing, Apple notarization, immutable R2 releases and signed in-app updates.
