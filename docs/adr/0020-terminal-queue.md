# 0020: The terminal's queue and offline selling

**Status:** accepted, 2026-12-30. Built with the terminal's selling screens.

## Decision

- **The terminal keeps three things in IndexedDB:** the terminal copy, the queue of commands (ADR 0019) and the last order number it used. A change reads and writes them in one transaction.
- **A screen shows the terminal copy with the queue replayed on it.** An action is replayed until a terminal copy downloaded after its answer holds it. A refused action is not replayed.
- **One sender.** Under a browser lock the terminal sends the queue in order, then downloads a new copy, and only when nothing is waiting. A second lock keeps an action from being queued on the old copy while the new one is on its way.
- **The queue belongs to the device credential.** It is sent with no staff session. Signing out and closing a shift work with actions unsent.
- **Invariant:** a terminal with an unsent action cannot be unpaired or paired again. A stored pairing the app cannot read shows the waiting actions instead of the pairing screen.
- **Invariant:** a refused action stays on the terminal until a signed-in staff member marks it seen. Of the other answered actions only the latest 50 are kept.
- **Invariant:** once the server refuses the device credential, the terminal keeps that it is revoked. With or without a connection it then signs no one in and queues nothing, until it is paired again.
- **An order number** is the terminal's code and the device's counter (ADR 0015). The counter starts again only with a new pairing, which has a new code.
- **The terminal copy carries** the tenant's tender types, what each open order has been paid and each customer's party kind.

## Why

- **Replay, not a second copy of the server's state:** the next download replaces what the device worked out, so the two cannot drift apart.
- **The queue is never dropped:** an unsent payment is money already taken.

## Costs

- A terminal revoked while it holds unsent actions cannot be paired again from the app. A manager records them by hand, then the site's data is cleared on the device.
- An action queued waits for a copy download in progress, for at most 10 seconds.
- A customer the terminal copy does not hold, such as an archived one on an open order, is not checked against a SKU's customer rule at the till.

## Options not taken

- **Clearing the queue on a revoke.** It would throw away sales.
