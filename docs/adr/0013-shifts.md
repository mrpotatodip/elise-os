# 0013: A shift belongs to a terminal, and closes once with a blind count

**Status:** accepted, 2026-12-30.

## Decision

- **A shift is a row of the POS** (`pos_shifts`): one terminal, the staff member who opened it and is accountable, an opening float, and once closed, the count, the expected cash, the variance, a reason and who closed it.
- **One shift is open per terminal,** kept by a unique index. Any staff member signed in at the terminal may open one or close the open one.
- **The client names both commands.** The shift's ID is the client ID of the open, and the close carries its own command ID, kept on the row. A resent command answers as the first did.
- **A close is one action.** The count and the reason arrive together, and only the answer holds the expected cash, so the count is blind, online or offline. The reason is required even when the count matches, because the cashier cannot know the variance when writing it.
- **The till shows the variance after the close.** The terminal copy carries this terminal's last closed shift, so offline it shows once the close is sent and a new copy arrives.
- **Expected cash** is float + cash sales − cash refunds + paid in − payouts (`expectedCash()` in `@repo/pos`). It is worked out at the close and stored.
- **A closed shift never changes,** kept by a trigger that refuses the update.

## Why

- **A close in two steps,** count and then reason, would show the variance while the shift can still be written, and would need a second state between open and closed.
- **A stored expected cash** keeps the variance as it was counted, whatever is recorded later.

## Costs

- No payment, paid-in or payout exists yet, so expected cash is the float until they do.
- A terminal revoked with a shift open leaves it open: only its own terminal closes a shift.

## Options not taken

- **A reason only when the count differs.** Asking for it after the count tells the cashier there is a difference, and a refused close invites a recount.
- **A table of command IDs for the close.** One column holds the one command a shift can be closed by.
