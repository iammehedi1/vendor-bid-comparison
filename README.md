# vendor-bid-comparison

Supply Panel: a browser-only bid comparison worksheet. Compare itemized supplier bids on the same basket by delivered cost and lead time, fill missing line prices, and record an award with a rationale that is kept as a snapshot. All data is synthetic.

[![CI](https://github.com/iammehedi1/vendor-bid-comparison/actions/workflows/ci.yml/badge.svg)](https://github.com/iammehedi1/vendor-bid-comparison/actions/workflows/ci.yml) [![Release](https://img.shields.io/github/v/release/iammehedi1/vendor-bid-comparison)](https://github.com/iammehedi1/vendor-bid-comparison/releases) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Live demo:** https://iammehedi1.github.io/vendor-bid-comparison/

![Bid matrix for three office suppliers, with the lowest unit bid per line highlighted, one bid missing a file rack price, and eligibility badges](docs/screenshot.webp)

## Why it exists

Picking the cheapest quote is easy to get wrong: one supplier leaves a line out, another is cheapest only because it delivers two weeks late, and months later nobody remembers why the award went where it did. This demo keeps the ranking and award rules in one tested module that the page runs unchanged.

## Quick start

```sh
git clone https://github.com/iammehedi1/vendor-bid-comparison.git
cd vendor-bid-comparison
npm test          # 21 tests, no dependencies to install
npm start         # serves on http://127.0.0.1:11707
```

Node 22+ for the tests, Python 3 for the static server.

## Example output

`npm run sample` replays a fixed session through `project.mjs` and writes [`docs/sample-session.txt`](docs/sample-session.txt) and [`docs/sample-award.csv`](docs/sample-award.csv). CI regenerates both and fails on any difference.

```text
Rank  Vendor            Delivered   Lead  Status
   1  Oak Desk Supply     $637.00     5d  complete, on time
   2  Dayline Office      $618.00    11d  complete, late
   3  Workroom Goods      $491.00     4d  missing File rack

error award  {"offer":"WORK",...}  Complete every required line before awarding.
ok    price  {"offer":"WORK","item":"rack","price":"29.50"}
error award  {"offer":"DAY","reason":"Cheaper"}  Dayline Office is not the top-ranked bid; give a rationale of at least 20 characters.
ok    award  {"offer":"WORK",...}  Award recorded for Workroom Goods.
```

## How it works

```mermaid
flowchart LR
  B[Bids per line + delivery + lead] --> E{Every required line priced?}
  E -- no --> X[Ranked last, cannot be awarded]
  E -- yes --> T{Lead time within 8 days?}
  T -- yes --> R1[On-time group, by delivered total, then lead]
  T -- no --> R2[Late group, by delivered total, then lead]
  R1 --> A[Award: top bid, or any complete bid with a 20+ character rationale]
  R2 --> A
  A --> S[Snapshot of vendor, lines, total, lead, rationale]
```

- `project.mjs` holds the rules; the page (`app.mjs`), the tests and `scripts/sample.mjs` import it.
- **Integer cents.** Prices are stored in cents; delivered total is quantity times unit price per line plus delivery.
- **Snapshot award.** The award copies the offer at the moment it is recorded, so later price edits do not change it. It also records which bid was top-ranked.
- **CSV export** is in USD with line totals, and cells that start with `=`, `+`, `-` or `@` are escaped against spreadsheet formula injection.

## Business rules

| Rule | Behaviour | Test |
|---|---|---|
| Delivered cost | Sum of quantity x unit price plus delivery, in cents | `delivered cost is quantity x unit price plus delivery` |
| Lead-time target | A cheaper bid over 8 days ranks after an on-time bid | `a cheaper bid over the lead-time target...` |
| Ties | Equal totals break on lead time, then vendor id | `ties break on lead time` |
| Missing lines | Incomplete bids rank last and cannot be awarded | `missing quotes cannot win...` |
| Rationale | Awarding anything but the top bid needs 20+ characters | `awarding anything but the top bid...` |
| Property | 300 seeded random bid sets: a complete bid always wins when one exists, and no bid is beaten on the sort keys by one ranked below it | `property: the top-ranked bid...` |

## Tests and compatibility

| Check | Where | Version |
|---|---|---|
| `npm run coverage` (node:test, 21 tests incl. shared `ui.mjs` parser, CSV and app load-state tests) | local and CI | Node 22 (CI), Node 24 (local) |
| `npm run sample` + `git diff --exit-code docs/` | CI | Node 22 |
| Browser: 1440x900 and 390x844, tab order, focus ring, 44px targets, contrast, price-award-export flow | local and published Pages URL | Playwright Chromium |
| `impeccable detect` design lint | local and published Pages URL | |

## Compared with real tools

Sourcing suites (SAP Ariba, Coupa, Jaggaer, Procurify) handle supplier portals, sealed bidding, approvals, contracts and purchase orders. This demo has none of that. It shows the comparison and award rules of a small bid in one readable, tested file.

## Limits

- One currency (USD), one basket, one target lead time; no partial awards or split orders.
- No sealed bids, approvals or audit trail beyond the award snapshot.
- One browser, `localStorage`; no purchase order is sent.

## Related demos

- [quote-to-invoice-desk](https://github.com/iammehedi1/quote-to-invoice-desk): the selling side of a quote.
- [reorder-planning-desk](https://github.com/iammehedi1/reorder-planning-desk): deciding when to buy again.
- [wholesale-order-desk](https://github.com/iammehedi1/wholesale-order-desk): case-pack ordering with volume pricing.

## License

MIT. Fonts are under the SIL Open Font License; see `fonts/`.
