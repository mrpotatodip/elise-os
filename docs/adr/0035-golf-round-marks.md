# 0035: Marking a golf round

**Status:** accepted, 2026-12-31.

## Decision

- **Permission:** marking a round's state or its caddie rating needs `round.mark`.
- **Rating:** poor, fair, good or excellent, one per round, as on the paper passport. It is optional, can be changed, and is taken once the round has started. A round that did not go out has none.
- **Partial:** records the holes played, 1 to 35. The holes booked stay as they were.
- **Voided passport:** the terminal copy keeps a void passport whose round has not ended, as it does a paid one, so staff can end the round and free the bag tag.

## Why

- **The permission is checked where the action is applied,** so a queued action is held to it as a request is. The register checks it too, as it must offline.
- **The rating waits for the start, not the finish,** because a passport paid early leaves the register when its round ends.

## Costs

- A permission role made before `round.mark` does not hold it.
- A round ended by mistake cannot be reopened.

## Options not taken

- **Cancelling the round when its order is voided.** The POS has no extension point for a void.
