# 0015: Orders, order lines and order groups

**Status:** accepted, 2026-12-30. Built with orders and lines.

## Decision

- **Entities (POS):** `pos_orders`, `pos_order_lines`, `pos_order_line_modifiers` and `pos_order_groups`. An order and an order group belong to one store. Any terminal of that store reads an order and adds lines to it.
- **The client names every record.** The order, the line and the group each take the client's ID, and a resend answers with the record as it is and writes nothing.
- **The order number** is the terminal's code, a hyphen and the device's counter, padded to five digits with no other leading zero. It is unique per terminal, and gaps are accepted.
- **A line is priced by the server** from the price lists, at the line's service time or else now, for the order's store, the customer's group and the order's channel. An order opened with no channel takes `counter`.
- **A line keeps what it was sold at:** the standard price, the unit price, the price row, the price data version the device sent, the tax class and the net. Each modifier choice keeps its own. No report recomputes them.
- **Line math:** (unit price + modifier prices) × quantity. A quantity is a whole number, so the net is exact.
- **Invariants:**
  - A SKU's customer rule holds for the line's SKU and every chosen add-on: `person` needs a customer who is a person, and `any` needs a customer of either kind.
  - Choices stay within the minimum and maximum of each group the product offers. An add-on is never a line of its own.
  - Only an open-price SKU takes a typed price, with a note and the `price.open` permission. Its standard price is the price typed, and it has no price row.
  - A new line adds one to the order's version and checks no version. A later state change sent with an older version is then refused.
  - A paid or void order takes no line.
  - An order's customer and a group's organiser are customer roles.
- **Till routes for customers:** a terminal finds customers by name and quick adds one. These belong to the platform core, so they need no module.

## Why

- **The record's ID is its command ID,** as for a shift (ADR 0013): each of these commands makes one record.
- **Adding a line bumps the version,** so a void or a payment made without seeing that line is refused.
- **A group belongs to a store,** as its orders do, so row-level security keeps one store's groups from another.

## Costs

- A bundle cannot be sold until its component lines are built.
- A line cannot be voided, split or moved, and a line for a closed order is refused rather than put on a linked order. Both come with order changes.
- An order joins a group only when it is opened.
- The database does not yet refuse an update to a line of a paid order.
- A permission role made before this has no `price.open` until someone adds it.

## Options not taken

- **A price sent by the device.** Online, the server has the price lists. Offline replay, where the device's price stands, comes with sync.
- **Modifier choices as JSON on the line.** Rows keep foreign keys to the choice, SKU, tax class and price row.
