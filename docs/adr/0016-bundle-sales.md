# 0016: Selling a bundle

**Status:** accepted, 2026-12-30. Built with bundle lines.

## Decision

- **Setup:** `POST /pos/skus/:skuId/bundle` makes a priced SKU a bundle, under `catalogue.manage`. It is refused when the price is below the fixed parts at today's standard prices, and when a bundle would hold a bundle.
- **Sale:** `POST /terminal/orders/:orderId/bundles` adds one line per component. The client names the sale and each line (`lineIds`, in component order), so a later command made offline can point at one line. A resend answers with the lines as they are.
- **No bundle line:** the bundle itself is not a line. Each component line keeps `bundle_id` (the client's sale ID), `bundle_sku_id`, `bundle_all_or_nothing` and `bundle_pricing`. The bundle's total is the sum of its lines' nets.
- **Snapshots of a component line:**
  - A fixed component keeps its own standard price, unit price and price row.
  - A share component keeps its catch-all standard price (its weight), the bundle's price row, and as unit price its amount over the component quantity, rounded down.
- **Invariants:**
  - A component line's net is its amount, which is not always unit price × quantity.
  - A bundle sold `n` times is one bundle's split times `n`, so every unit splits the same way.
  - A sale with an archived component is refused.
- A bundle takes no modifier choices.

## Why

- **Lines carry the bundle** so every report, payment and credit reads one kind of line and no header can disagree with them.
- **`all_or_nothing` is copied onto the line,** as the other sold facts are.

## Costs

- The bundle's own price row is kept only on its share lines.
- A component whose product has a required modifier group is sold in a bundle without it.
- Splitting a component line by quantity must divide its net, not multiply its unit price.
- Two setups at once could still put a bundle inside a bundle.
