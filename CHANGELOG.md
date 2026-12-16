# Changelog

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
