# 0039: A module's forms are on its own screen, not on the selling screen

**Status:** accepted and built, 2026-12-31. It changes the terminal extension points of ADR 0036.

## Decision

The register's selling screen belongs to the POS. A module puts its forms on its own full screen, one tap from selling.

- **Removed:** the slots to start an order (`start`) and to show order details (`details`).
- **Added:** `summary`, one read-only line about an order of the module's, shown on the order with a button that opens the module's screen on it.
- **Kept on the selling screen:** order search, the words for an order, and the payment check.
- **Screen:** a tab beside selling. It is given the order it was opened on, starts orders, and sends the cashier back to sell on one.

Golf's screen is the front desk: passports are opened and looked after there.

## Why

- **Golf's forms buried the POS.** A passport's round, caddie, bag tag and locker key sat above the order's lines, and the new passport form took the place of the item grid.
- **Each module would add to the same two columns,** so the selling screen would grow with every module.
- **Check-in is its own job** at its own desk (issue 78).

## Costs

- Returning a locker key before payment takes a tap to the front desk and one back.
- A module with a small control, such as a single button, still needs a screen for it.

## Options not taken

- **A tab for the module beside the order's lines.** It keeps module forms in the narrow order panel, and starting an order still replaces the item grid.
