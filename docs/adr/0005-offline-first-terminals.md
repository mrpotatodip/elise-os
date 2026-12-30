# 0005: Offline-first terminals, reversing v5

**Status:** accepted, 2026-12-30. Nothing is built yet.

## Decision

A terminal keeps working without a connection. It keeps a local copy of its store's catalogue, prices, open orders and open shift, and records each action with a client ID in a local queue. When it is back online it sends the actions in order, and the server answers each one `sent` or `refused`. The server's validation is final, and staff resolve every refused action. A terminal numbers its own documents from its own series, so offline numbers never clash. Details: `docs/design/pos-design.md`, section 3.

This reverses the golf POS design v5 (`docs/design/golf-pos-design-v5.md`, section 13), which ran online only, with a 4G backup and pre-numbered paper slips when both links failed.

## Why

- **The current app already works this way.** Its staging build queues actions in IndexedDB with client UUIDs, sends them in order under a browser lock, and blocks logout while any are unsent. Staff already know the flow, and the queue already exists.
- **Paper slips cost more than they save.** Each slip has to be entered again after the outage, priced as of its time and accounted for at day end, and the cash has to go in a separate envelope. Every step is manual and can be missed.
- **A till that stops is the worse failure.** A terminal that cannot sell costs more than a sync conflict that staff resolve later.
- **The client-ID rule makes replay safe.** Every command already carries a client ID (`docs/standards/core-and-modules.md` 1.5), so a resend changes nothing.

## Costs

- The server must handle actions that were valid on the device and are no longer valid: a slot that filled, a balance already spent, an order that another terminal paid. Each needs a defined refusal and a way for staff to resolve it.
- Reports must allow for late entries. An entry for a closed business day shows in the prior period block of the next open one.
- The device holds a copy of one store's data, so a stolen tablet exposes that store until its credential is revoked.

## Rules that follow

- **Online only:** anything that spends a balance the server holds (redeeming store credit, charging a house account, using a counted entitlement), credit orders and refunds, booking or moving into a resource slot, and opening or closing a business day.
- **Money already taken is never refused.** A payment is always recorded in its shift. What it cannot allocate, because the order was paid or voided meanwhile, becomes store credit for the order's customer or the bearer, and is a refused action for staff to resolve.
- **Adding a line does not check the order's version;** state changes do (paying, voiding, moving, splitting, discounting). A line for an order already paid or void goes on a linked order.
- **A price the device had not yet synced is flagged, not refused.** Each line records the price data version the device used; the line's snapshot is never changed.
- **Manager approvals work offline with an offline PIN,** a second PIN each approver sets that is valid only offline. The device keeps its verifier under a non-extractable WebCrypto key, only for staff with that approval at that store. The key cannot be copied off the device, but whoever holds the device can still call it outside the app and try every PIN of 4 to 6 digits in minutes, so a cracked offline PIN must give no online approval. Revoking the terminal revokes its offline PINs, the server checks each approval again on arrival, and every offline approval is reported to its approver.
- **A lost terminal resets the staff PINs it held.** Staff PINs are checked offline the same way, and a staff PIN works at every paired terminal, so the same search on a stolen tablet would let someone sign in as that staff member anywhere in the store. Revoking a terminal forces a new staff PIN for every staff member whose verifier it held; until then they cannot sign in at any terminal.
- **The unsent queue belongs to the terminal's credential,** not to a staff session. A cashier can close a shift offline (the count goes with the queue) and log out; only unpairing a terminal with unsent actions is blocked.
- **A business day can close with terminals still unsent.** The close lists them; their actions land in the next day's prior period block.

## Options not taken

- **Online only, with paper slips (v5).** Simple on the server, but every outage turns into manual re-entry and reconciliation.
- **Online only, with no fallback.** A connection failure stops the till.
