# Markotter

Chrome MV3 extension of handy tools for marketers. Always call it Markotter in code, docs, files and repos. Current tools: Color picker, Font finder, SEO check, UTM builder, QR code maker (brand names, US spelling). Public copy names no fixed count of tools.

## Stack and layout

- WXT 0.21 + React 19 + TypeScript, Vite, Vitest, Playwright. Node 24.x, pnpm 11.25.0 (exact).
- `entrypoints/` — background service worker, popup, side panel.
- `src/ui/` — React components (CSS modules + `tokens.css`). `src/lib/` — pure logic (utm, qr, colors, storage, seo, font-inspector, page-access).
- `tests/unit/` (Vitest) and `tests/browser/` (Playwright, isolated profile).
- `docs/` — decision records. Read `docs/architecture.md` and `docs/security.md` before changing permissions, storage or page injection.
- `landing/` is a separate git repo (ignored here). `outputs/` holds release zips, previews and perf runs. `experiments/` is a probe, not shipped.

## Commands

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check          # typecheck, lint, format:check, unit tests, build, package check
pnpm test           # unit tests only
pnpm test:browser   # Playwright; first: PLAYWRIGHT_BROWSERS_PATH=.cache/browsers pnpm exec playwright install chromium
pnpm release:zip    # reproducible release ZIP + hashes from .output/chrome-mv3 (build first)
pnpm store:assets   # Store screenshots/promo tiles into outputs/store (build first)
```

Run `pnpm check` before calling a change done. Use the production build (`pnpm build` → `.output/chrome-mv3`) for CSP/network verification.

## Rules

- Never publish, upload to the Chrome Web Store, or deploy anything without my explicit approval.
- Keep the privacy model: no host permissions, no content scripts registered automatically, injection only via `chrome.scripting.executeScript` under activeTab, isolated world only. No network requests from the extension.
- Never write full URLs or QR text to `storage.local`, and never store SEO or font snapshots. Full drafts live only in `storage.session` in validated 8-hour envelopes; only presets, appearance and the last 12 colors persist locally.
- Render page-origin data as text only.
- Dependencies: exact versions (`save-exact`), lifecycle scripts stay disabled (`ignore-scripts`). Don't add dependencies without asking.
- Don't use or modify the user's normal Chrome profile; browser tests use disposable profiles.
- Keep docs in `docs/` in sync when behavior, permissions or test evidence change, and don't claim manual checks (native EyeDropper, side panel, Windows, Chrome 155) were done unless they were.
