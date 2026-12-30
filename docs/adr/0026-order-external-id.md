# 0026: The external ID of an order

**Status:** accepted, 2026-12-31. Built.

## Decision

- **Field (POS):** an order may carry one external ID, a number issued outside the system. Staff type it when the order is opened; the system never makes one. It is up to 64 characters, kept as typed with the outer spaces removed.
- **Invariant:** no two open orders of a tenant hold the same external ID, letter case ignored. A unique index keeps it, over open orders only, so the value is free again once its order is paid or void. A second holder is refused with `EXTERNAL_ID_TAKEN`.
- **Offline:** the terminal refuses a value that an open order it knows of holds. The server decides at sync and refuses the queued open.
- **Linked order:** it does not take the closed order's external ID.

## Why

- **One name, no golf.** The first use is a bag tag. The POS calls it an external ID.
- **Per tenant, not per store,** so one number names one open order wherever it is asked for.
- **A linked order starts without it.** The closed order's value may be on another open order by then, and a late line must not be refused for that.

## Costs

- Two terminals offline can take the same value. The second open is refused at sync, its lines are refused with it, and money taken for it becomes store credit.
- A terminal's copy holds its store's orders, so a value open at another store is refused only by the server.
- An order's external ID cannot be changed or added after it is opened. A module that needs that adds it.
- A linked order is found by its number or customer, not by the external ID.

ADR 0024 lets a module keep the value taken after the order closes. ADR 0031 builds that hold, and lets a module set the value after the order is opened.

## Options not taken

- **A golf column, or a tag table.** The POS would name a business concept, or join for one value.
- **Opening the order without the value and flagging it.** A second holder is to be refused.
