# 0019: Sync up: one queue of commands, each sent or refused

**Status:** accepted, 2026-12-30. Built with the sync-up route.

## Decision

- **One route takes the queue.** `POST /terminal/sync` takes the terminal's device credential and no staff session, so a cashier who logged out leaves nothing stuck. Each command names the staff member who signed it and when. The tenant, store and terminal come from the credential.
- **One command, one savepoint.** A batch applies in order in one transaction, with the terminal row locked. A refused command leaves nothing behind and the batch goes on. Each command is applied by the service that serves it online.
- **The answer is kept** in `pos_sync_actions`, unique on tenant and command ID, with the command as sent. A resend answers from that row and writes nothing.
- **Device time is the action's time,** never later than the server's. It dates the order, line, shift and payment.
- **A queued line carries the device's price snapshot,** and the server keeps it. It is flagged `PRICE_NOT_SYNCED` when the server would price it differently now.
- **A queued sale stands through catalogue and role changes.** A line or bundle that an archive, an add-on-only or customer rule, a modifier rule or an open-price rule would now refuse is applied and flagged with that code. An unknown ID is still refused.
- **Price data too old.** Each batch names the price data version of the copy the device has saved (`heldPriceVersion`), which is recorded on the terminal. A line with an older one is refused (`PRICE_DATA_STALE`).
- **The signer** must be staff of the terminal's store, not ended at the action's time (`STAFF_NOT_ALLOWED`, `STAFF_ENDED`). Money taken or counted (a payment, a shift open or close) is recorded anyway and flagged with that code.
- **Money already taken is never refused** for the state of its orders. A queued payment checks no order version. It pays each order as far as the order is still due. The rest of a sale, and all of it for an order that is paid, void or unknown, is a `deposit` payment issued as store credit, so each payment's amount equals its allocations plus its store-credit movements. A sale that is partly allocated is recorded as a `sale` and a `deposit`.
- **A deposit on a cash tender counts as cash sales** in a shift's expected cash.
- **A payment whose shift the server lacks** goes in the terminal's open shift (`SHIFT_MISSING`). A payment for a closed shift goes in that shift (`SHIFT_CLOSED`).
- **Store credit** is `pos_store_credits` and `pos_store_credit_movements`, which `elise_app` may only select and insert. Its holder is the order's customer, or none for a bearer.
- **Staff resolve** each refused or flagged action with a note, from the dashboard: `GET /pos/stores/:storeId/sync-actions` and `PATCH /pos/sync-actions/:commandId`. Only the resolution columns can be updated.

## Why

- **A table of its own, apart from `tenant_commands`,** because staff list and resolve these rows, and `tenant_commands` is never updated.
- **Reusing the online services** keeps one set of rules for orders, lines and shifts.

## Costs

- A payment that is refused as malformed (unbalanced, no reference) or with no open shift at all is only kept as a refused action. Staff record it by hand.
- A store credit has a code, but nothing prints or redeems it yet.
- The terminal must send its queue before it downloads a new copy, or lines queued on the old copy are refused.
- The server trusts the paired device for who signed, when, and at what price.
- A closed shift's expected cash does not change when a late payment lands in it.
- One batch holds its order locks until it ends. Two batches that cross can deadlock, and the terminal sends again.
- Any staff member of the store with a dashboard login may resolve an action.

## Options not taken

- **A transaction for each command.** It releases locks sooner, but a request runs in one tenant transaction (ADR 0001).
- **Pricing queued lines on the server.** The customer was already told the price.
