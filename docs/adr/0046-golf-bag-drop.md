# 0046: A bag drop holds the bag tag before a passport exists

**Status:** accepted and built, 2027-01-02.

## Decision

- **Entity:** `golf_bag_drops` holds a store, a bag tag, a club count of 1 to 99, who took it and when. A release time is empty until the bag is released.
- **Invariant:** one unreleased bag per tag in the tenant, whatever its case. A unique index keeps it.
- **Invariant:** a bag drop is refused for a tag a passport holds (ADR 0031).
- **The tag and the passport:** the bag drop keeps the tag in golf's own table. A passport later takes the same tag as its order's external ID (ADR 0029) and is linked to the drop. The link and the release are not built yet.
- **Terminal copy:** the store's unreleased bags.
- **Extension point:** a terminal module may keep a part of the register that belongs to no order. The screen reads it, and a queued action changes it offline.
- **Screen:** golf keeps one screen (ADR 0039), with a view for the front desk and one for the bag drop.

## Why

- **The bag arrives before the player registers,** so the tag has no order to be the external ID of.
- **Not an order.** A bag drop sells nothing, and an order for it would be listed, numbered and closed for no sale.

## Costs

- Two tables can name one tag. A passport tagged with a dropped tag is allowed, as it is the same player's bag until the link says which drop it is.
- Until a bag can be released, its tag cannot be dropped again.
- Two terminals offline can take one tag. The second drop is refused at sync.

## Options not taken

- **Holding the tag on an empty order.** The POS would carry a record that is never paid.
- **A permission of its own.** Any signed-in staff sets a bag tag on a passport today, and dropping a bag is no more.
