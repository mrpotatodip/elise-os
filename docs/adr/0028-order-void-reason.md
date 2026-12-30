# 0028: Voiding an order keeps a reason

**Status:** accepted, 2026-12-31. Built with voiding from the register. Adds to ADR 0018.

## Decision

- **Voiding an order takes a reason,** 1 to 500 characters, as voiding a line does. The online route and the queued `order.void` command both require it.
- **The reason is kept** on the order in `pos_orders.void_reason`, beside who voided it and when. The database refuses a reason on an order that is not void.

## Why

- A cashier is asked why an order was voided. A reason that is only asked for, and then dropped, tells a manager nothing.

## Costs

- An order voided before this change has no reason, so the database does not require one.
- No screen shows the reason yet.
