# 0025: Golf passport and round

**Status:** accepted, 2026-12-31. Not built.

## Decision

- **Entities (golf):** passport (one per POS order of that type), round, round line, caddie, locker key loan, outlet and SKU charge type. Tables are in the `golf_` group.
- **Invariants:**
  - A passport has exactly one player, the order's customer, and at most one round.
  - The paper serial and the passport number are unique in the tenant.
  - A round needs a caddie before it starts.
  - A bag tag is held by one passport while its order is open or its round has not ended.
  - An order with a locker key out cannot be paid.
- **The passport number carries the terminal code,** `yymmdd-<terminal code>-NNN`.

## Why

- **The terminal code keeps numbers unique offline,** as for order numbers (ADR 0015).
- **The bag tag outlives payment** so a player who paid early can still be found at a tee house.
- **One player per passport** matches the paper form. A flight is an order group.

## Costs

- A round nobody ends keeps its bag tag taken until staff end it.
- The number differs from the `yymmdd-xxx` form first planned.

## Options not taken

- **One daily counter for the store.** It needs a connection or a single issuing terminal.
- **Block payment until the round ends.** A missed tap would hold a player at the counter.
