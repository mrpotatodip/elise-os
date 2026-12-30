# 0012: A terminal is paired once, and a staff session is a signed token

**Status:** accepted, 2026-12-30.

## Decision

- **A terminal is a row of one store** (`tenant_terminals`), with a code of 1 to 8 capital letters or digits that will prefix its order numbers. The code is unique in the tenant and is never used again, even after a revoke. Making and revoking one needs the permission `terminal.manage`, from a manager whose stores include the terminal's.
- **A pairing code** is 10 letters and digits, typed on the tablet. It is kept only as its SHA-256, lasts 24 hours and works once.
- **A device credential** is a random token of 32 bytes, kept only as its SHA-256, sent as a bearer token. `elise_auth` reads the one terminal row whose pairing code or credential hash the transaction names, and the tenant and store come from that row. A request with a credential runs in one tenant transaction with `app.store_ids` set to that store and `app.terminal_id` set.
- **A staff session is not a row.** Signing in with the staff PIN returns a token signed with `AUTH_SECRET` over the terminal, the staff member, an end time 12 hours on and the PIN verifier. It works on that terminal only. Every request reads the staff role again, so ending it, or changing, resetting or revoking its PIN, ends the session.
- **A paired terminal holds the verifiers of the active staff allowed at its store.** Revoking it clears the staff PIN and offline PIN verifiers of those staff. A terminal that was never paired held none.
- **The last revoked PIN cannot be set again.** Its verifier is kept in `dead_pin_verifier`, which only the PIN route reads, to refuse the same digits.

Terminals and their staff belong to the platform core, so every module needs these.

## Why

- **One row names the tenant and store,** so nothing a tablet sends can widen what it reaches.
- **A signed token needs no session table,** and nothing to clean up in other stores when a PIN is revoked.
- **Resetting every staff member of the store is the safe reading** of "whose verifier it held": it can reset one too many, never one too few.

## Costs

- A staff session cannot be ended by itself on the server. The terminal drops the token to sign out.
- A manager of one store who revokes a terminal can reset the PIN of staff whose stores they do not cover, and then a manager who does cover them sets the new one.
- The staff list of a store's terminals is what a revoke resets. The change that lets a staff role's stores be edited must record which verifiers each terminal was sent, or reset them on the edit.
- An unused pairing code cannot be issued again. A manager whose code expired revokes the terminal and makes one with a new code.
- The PIN sign-in has no limit on wrong tries. Whoever holds a paired tablet's credential can try every PIN against the API until the terminal is revoked.

## Options not taken

- **A staff session row.** It allows sign-out on the server, but a revoke then has to end rows of other stores' terminals, which a narrow manager's store scope hides.
- **The staff PIN on every request.** It would be kept on the device in plain form.
- **A record of the verifiers each terminal was sent.** Nothing sends them yet.
