# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Booth Plus is an unofficial Chrome / Firefox extension (both Manifest V3) that makes it easier to find VRChat assets on BOOTH. It is built with WXT + TypeScript, and the UI uses plain DOM APIs with no UI library. There is no backend and no background script: everything runs in content scripts.

## Commands

```sh
npm install                  # postinstall runs `wxt prepare`, which generates .wxt/ (tsconfig.json extends it)
npm run dev                  # Chrome with hot reload (dev:firefox for Firefox)
npm run build                # .output/chrome-mv3 (build:firefox -> .output/firefox-mv3)
npm run compile              # type check
npm test                     # unit tests (Vitest + happy-dom)
npm run test:e2e             # Playwright; its global setup builds both browsers' extensions first

npx vitest run tests/urls.test.ts -t "part of the test name"
npx playwright install chromium firefox      # once, before the first E2E run
npx playwright test e2e/darkMode.e2e.ts --project=chromium
```

There is no linter. CI runs `compile`, `npm test` and `test:e2e`.

`npm test` prints stack traces from `darkMode.test.ts` even when every test passes; go by the summary.

## Workflow

`main` is protected: work on a branch and open a pull request. Merging requires the `unit` and `e2e` CI jobs, and only merge commits are allowed.

`README.md` (user-facing, Japanese) describes every feature, supported page, permission and request made to BOOTH. `docs/design.md` (Japanese) records why each feature (F1-F13) works as it does, what was observed on BOOTH, and the UI rules. Read the matching section before changing a feature, and update both when behavior changes. Parts of the design document are marked 未実装 (not implemented), such as tag exclusion, the options page and the IndexedDB cache.

## Architecture

**Entrypoints are thin.** Each `entrypoints/*.content.ts` picks its URL matches and timing, starts features from `src/features/`, and passes their cleanup functions to `context.onInvalidated`. Features return a cleanup function or an object with `dispose()`.

- `document_start` scripts (`darkMode`, `wideLayout`, `boothSections`, `forceEnglish`) change how BOOTH itself looks, so they must act before the first paint. `<head>` and `<body>` may not exist yet.
- `document_idle` scripts add UI. `search` and `dashboard` both run `runItemListPage` (`src/features/itemListPage.ts`), which wires up all card and menu features. They are separate because match patterns cannot exempt one `accounts.booth.pm` page from excluding the rest.

**`src/booth/` is the site adapter**, the only place that knows BOOTH's DOM and URLs. Selectors belong in `selectors.ts`, with the date the markup was observed. When BOOTH changes its markup, start there. `pageHealth.ts` detects missing parts so the menu can tell the user; features themselves silently do nothing when their elements are absent.

**Card pipeline.** BOOTH has three card markups (legacy, modern, shop page), which `card.ts` normalizes to `ItemCard`. `observeCards` calls back once per card, including cards added later by BOOTH's React or by infinite scroll, and `runItemListPage` passes each one to every feature's `handleCard`. A new card feature plugs in there and needs no infinite-scroll handling of its own. Apply visual effects to `card.frame` rather than `card.element`, because shop card roots are `display: contents`.

**Storage** (`src/storage/items.ts`) defines all typed items.
- Bump `version` and add a migration when an item's shape changes, including when adding a field to `settings`.
- Values read at `document_start` are separate items rather than fields of `settings`.
- Use `sync` for preferences and `local` for data that is large or machine-specific.
- Features watch items so changes from the menu apply to the open page. `followItem` handles the race between the first read and a change.

**Requests to BOOTH** are deliberately limited: same-origin only, sequential and delayed for bulk reads, cached where possible, and bulk syncs only on a user's click. Shop pages can fetch only their own items, and `accounts.booth.pm` cannot fetch item pages (`sameOriginItemPageUrl`).

**Dark mode** generates override stylesheets from BOOTH's own CSS instead of using a page-wide filter, and caches them by URL. Bump `DARK_CSS_GENERATOR_VERSION` in `converter.ts` when the generated output changes, or stale cached CSS will be used.

## UI conventions

- All user-facing text goes in `src/ui/messages.ts`, in both Japanese and English. `MESSAGES` is reassigned by `applyMessageLanguage`, so entrypoints await that before building UI, and module-level constants must not capture its values.
- Inline additions to BOOTH's pages use light DOM with `bp-` prefixed classes, never BOOTH's own classes. Modals and panels use Shadow DOM (`createShadowHost`, with CSS imported as `?inline`).
- Take colors, radii and shadows from `src/ui/tokens.css`; dark mode overrides the color tokens under `html.bp-dark`. Section 5.1 of `docs/design.md` sets spacing, font weights, icon style and color roles.
- BOOTH's header is rendered by React and can drop inserted elements; `keepPlaced` in `src/ui/dom.ts` puts them back.
- `src/ui/brandMarkPaths.ts` and `public/icon/*.png` are generated by `scripts/generate-icons.ps1`; edit the script, not the output.

## Tests

- Unit tests use WXT's `fakeBrowser` for storage and hand-written HTML trimmed from real BOOTH pages. happy-dom has no layout, so tests set positions by hand; behavior that depends on real layout or CSS belongs in E2E.
- E2E tests (`*.e2e.ts`) load the built extension into real Chromium and Firefox. `e2e/test.ts` serves BOOTH URLs from `e2e/fixtures/` and refuses all other requests, so tests never reach the real site. Import `test` and `expect` from there, and add new pages to `FIXTURE_ROUTES`.
