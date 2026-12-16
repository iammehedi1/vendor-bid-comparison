# Release notes

## v1.1.1 - 2026-12-17

- Hardening fixes; see `CHANGELOG.md`.
- Local checks (macOS, Node 24.24.0): `npm run coverage` 21 tests pass, line coverage `project.mjs` 99.20%, `ui.mjs` 97.56%; `npm run sample` leaves `docs/` unchanged.
- Not yet verified in CI or a browser.

## v1.1.0 - 2026-12-16

- Tested commit: `5b9890a`. The commit that adds this file changes only this file; CI runs on it as well and the release tag points at it.
- CI run: https://github.com/iammehedi1/vendor-bid-comparison/actions/runs/49845204255 (test: success, pages: success)
- Pages: https://iammehedi1.github.io/vendor-bid-comparison/ (deployed from GitHub Actions; previously the legacy branch build)

### Checks run locally (macOS, Node 23)

- `npm run coverage`: 16 tests pass; line coverage project.mjs 93.40%, ui.mjs 97.50%.
- `npm run sample`: regenerates the files under `docs/sample-*`.
- Playwright Chromium against `npm start` (127.0.0.1:11707) at 1440x900 and 390x844: no console errors, no horizontal scroll, no interactive target under 44px, no text under WCAG AA contrast (computed per element), visible focus on every tab stop, and a scripted flow: fill a missing price, reject a cheap late award without rationale, award the top bid, reload, download the award CSV, reset.
- `impeccable detect` on the local page: clean.

### Checks run in CI (ubuntu-latest, Node 22)

- `npm run coverage`
- `npm run sample && git diff --exit-code docs/`
- Pages artifact contains only the app files (tests, scripts and docs are not published; `project.test.mjs` returns 404).

### Published URL verification

- `curl` 200 for the page, CSS, modules and fonts.
- The same Playwright checks and scripted flow against the published URL: all passed.
- `impeccable detect https://iammehedi1.github.io/vendor-bid-comparison/`: clean.

### Not covered

- Browsers other than Chromium; no screen reader run (names and roles checked through the DOM only).
