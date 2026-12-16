# Changelog

## 1.1.1 - 2026-12-17

- `whole` accepts only plain decimal whole numbers, rejecting hex, exponent and near-integer decimal strings.
- Text and rationale limits count Unicode code points instead of UTF-16 code units.
- Malformed `open-bid` input and unknown actions fail with validation errors instead of a `TypeError`; unknown actions are rejected before vendor lookup.
- Quantities and lead times from saved state are escaped in the generated matrix HTML.
- Saved browser state is validated before use; malformed or legacy state falls back to the example data with an error message instead of crashing on load.
- Tests: 21 node:test tests, including regression tests for the fixes above.

## 1.1.0 - 2026-12-16

- Bids over the 8-day lead-time target now rank after on-time bids, with "Best on-time bid", "Best complete bid" and "Complete, late" badges.
- Awarding any bid other than the top-ranked one needs a rationale of at least 20 characters; the award records which bid was top-ranked.
- Award CSV is in USD with line totals and a top-ranked row.
- Errors show next to the form that caused them; a footer button resets the demo data.
- 44px touch targets, focus rings on inputs, and a synthetic-data note on the page.
- Tests: 16 node:test tests including a 300-run seeded property test; `npm run sample` writes a reproducible session to `docs/`.
- CI runs coverage and the sample diff, then deploys GitHub Pages from Actions.

## Before 1.1.0

- First public version: itemized bid matrix, missing-line detection and award snapshot.
