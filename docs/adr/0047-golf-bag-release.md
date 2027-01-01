# 0047: A dropped bag keeps its tag until it is released

**Status:** accepted and built, 2027-01-02. Changes ADR 0031.

## Decision

- **Release:** the caddie house releases a bag after play. The bag drop keeps when, who and the clubs counted again, beside the count taken at the drop.
- **Invariant:** a bag is released only when its passport's order and every order linked to it owe nothing. A bag with no passport can be released.
- **Whose bag:** the passport that took the drop, or else the passport at the store that is tagged with the drop's tag. That passport takes the drop at release.
- **The tag:** a passport's tag that came from a bag drop stays taken until the release. Ending the round no longer frees it. A tag that came from no bag drop still frees when the round ends, as ADR 0031 says.
- **An open order with nothing owed** gives up its external ID at release.
- **A club count that differs** is shown before the release and recorded. It does not block the release.
- **Terminal copy:** a paid or void passport stays until its bag is released.
- **Switching golf off** is refused while a bag is not released (ADR 0036).

## Why

- **The bag is the thing the tag names.** The club holds the bag until the player has paid.
- **A tag from no bag drop has nothing to release,** so the round is still what ends it.

## Costs

- A released bag is not taken back. A wrong release means a new bag drop.
- Offline, a terminal knows only the payments it has seen. The server refuses a release of an unpaid bag at sync.
- Every dropped bag has to be released, or its tag stays taken.

## Options not taken

- **Releasing at round end when paid.** No one would count the clubs again.
- **A bag record for every typed tag.** It would have no club count.
