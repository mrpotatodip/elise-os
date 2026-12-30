# 0034: Outlets and the posting terminal

**Status:** accepted, 2026-12-31.

## Decision

- **Posting terminal (POS):** an order line keeps the ID of the terminal that added it (ADR 0024). A split or moved line keeps the one it had.
- **Outlet (golf):** a named set of one store's terminals. A terminal is in at most one outlet.
- **Membership:** one `golf_outlet_terminals` row per terminal, whose outlet is changed or emptied, never deleted.
- **Permission:** outlet setup takes `terminal.manage`.

## Why

- **One outlet per terminal** counts each line once in sales by outlet.
- **A store's terminals only,** because a terminal sells for one store and a report is read per store.
- **No new permission.** Whoever sets up the terminals groups them.

## Costs

- A report that groups lines by outlet uses the terminal's outlet of today, so moving a terminal moves its past sales.
- An outlet cannot be renamed or removed yet.

## Options not taken

- **The outlet on the line.** The POS would name a golf concept.
- **An outlet column on terminals.** A platform table would name a golf concept.
