# 0023: Five wrong tries lock a staff PIN at the server too

**Status:** accepted, 2026-12-30. Replaces the cost in ADR 0012 and ADR 0021 that the API has no try limit.

## Decision

- **The API counts wrong staff PIN tries per staff member** (`party_staff.pin_failures`), across all terminals. A right PIN starts the count again. The fifth wrong try locks, and a locked staff member gets `PIN_LOCKED` whatever PIN is sent.
- **A staff manager unlocks,** on the dashboard (`DELETE /staff/:staffId/pin-lock`) or at a terminal with their own staff session (`DELETE /terminal/staff/:staffId/pin-lock`), never themselves at the terminal. Setting a new staff PIN also unlocks.
- **Invariant:** nobody unlocks a staff member who holds a permission they do not hold (ADR 0022), or unlocking would give them unlimited guesses at that PIN.

The staff role belongs to the platform core, so every module needs these.

## Why

- A PIN has 4 to 6 digits. Whoever holds a paired tablet's credential could try them all against the API.

## Costs

- Whoever holds a device credential can lock every staff member of its store, until the terminal is revoked and a manager unlocks them.
- The count is separate from the terminal's own lock (ADR 0021). Offline, a staff member locked at the server can still sign in on a terminal where they are not locked.
- A session signed in before the lock stays valid.
- If the only person holding every permission is locked, they unlock themselves on the dashboard with their login.
