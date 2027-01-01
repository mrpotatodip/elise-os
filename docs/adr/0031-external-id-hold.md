# 0031: Holding an external ID, and setting it later

**Status:** accepted, 2026-12-31. Built. ADR 0047 changes when a bag tag from a bag drop frees.

## Decision

- **Hold (POS):** an order may hold its external ID. A held value stays taken after the order closes, until the module that set the hold releases it. The unique index of ADR 0029 covers open orders and held ones.
- **Set later (POS):** a module may set or replace an order's external ID after the order is opened.
- **Closed orders:** a paid or void order still never changes, apart from its external ID and the hold on it. The database trigger allows those two columns and no other.
- **Bag tag (golf):** the bag tag of a passport is its order's external ID, held while the round is not over. `setRoundState` is the one place a round changes state, and it releases the hold.
- **Refusal:** a bag tag another passport holds is refused with `BAG_TAG_TAKEN`, naming that passport.
- **Terminal copy:** it holds the paid orders of passports whose round has not ended.

## Why

- **One index decides.** A table of holds beside the orders could not stop an open order and a hold from taking the same value at once.
- **The tag comes late.** The master caddie may give it after the player paid.
- **The number is not money.** Changing how an order is found leaves what was sold and paid as it was.

## Costs

- A closed order's external ID can change, so a record that needs the value as sold has to copy it.
- A queued refusal carries a code only, so the passport is named at the till from its own copy, and online.
- A voided passport whose round was never ended still holds its tag.

## Options not taken

- **A tag on the golf record.** An ordinary order could then take the same number.
- **Releasing by time.** A forgotten round is ended by staff, not guessed.
