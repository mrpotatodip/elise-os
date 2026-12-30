# 0009: Catalogue and price model

**Status:** accepted, 2026-12-30. Built in POS step 1 (`docs/design/pos-design.md` section 6).

## Decision

- **Entities (POS):**
  - `pos_categories`: each tenant has one flat list, and a product is in exactly one category.
  - `pos_tax_classes`: a key and a name per tenant. The rates come in step 4, once the accountant confirms them.
  - `pos_channels`: a key and a name per tenant, starting with `counter`.
  - `pos_products`, `pos_skus`: a SKU has a code, a variant label, a tax class, a customer rule (`none`, `any` or `person`), and the flags `discountable`, `sold_alone` and `open_price`.
  - Modifier groups, whose choices point to SKUs.
  - Bundles, whose components are SKUs.
  - `pos_price_lists`, `pos_price_rows`.
- **Entities (platform core):** a holiday calendar per store, and the types `Instant`, `BusinessDate`, `LocalTime` and `Id<…>`, with `businessDateOf()`.
- **Extension point removed:** module price dimensions. A price row can depend only on the customer group and the channel.
- **Golf:** the number of holes is a SKU variant (green fee 9, green fee 18), and 27 and 36 holes are bundles.
- **Invariants:**
  - A price row is never edited. A change is a new row with a later `effective_from`, a business date.
  - Price list dates, `effective_from`, days and holidays are compared against the business date of the line's service time. The time window is compared against the store's local clock, and it crosses midnight when its end is before its start.
  - The standard price list has a row with no dimensions for every sellable SKU that is not open-price, in force on the sale's business date. Otherwise the SKU cannot be sold.
  - In one list, a row is refused when another row for the same SKU could match the same sale with equal specificity.
  - Every change to the catalogue, a price list, a price row or a holiday bumps the tenant's `price_data_version` in the same transaction.
  - A listed price is never overridden at the sale. Only an open-price SKU takes a typed price, with a note and the `price.open` permission.
  - A fixed bundle component is charged at its own SKU's resolved price. The share components split the rest of the bundle price by their catch-all standard prices. A bundle needs at least one share component with a weight above 0, and contains no bundle.
  - Products, SKUs and price lists are archived, never deleted. A SKU code is unique per tenant and never changes.
  - A required modifier group has a minimum of at least 1 pick, and no group's minimum is above its maximum.
  - Every change to the catalogue writes the audit log, by a database trigger, in the same transaction.
  - A bundle's components never change once it is set up: a new set of components is a new bundle SKU. A sold line can then always be credited against the components it was sold with.
  - A price list names its stores as a list of store IDs on the list, checked by the database against the tenant's stores.
  - A write needs a permission of the staff role: `catalogue.manage` for the catalogue, `price.manage` for price lists, price rows and channels, and the platform core's `store.manage` for a store's holidays, which the POS and bookings both read.
  - A new tenant starts with its standard price list and its `counter` channel.
- **Setting:** `prices_include_tax`, true by default. A price row stores the price the customer sees. The accountant confirms the default in step 4.

## Why

- **Holes as variants keeps bundles simple.** A bundle component is a SKU. If holes were a price dimension, every component would need its own dimension values, and golf was the only user of module dimensions.
- **A modifier choice that is a SKU reuses everything a SKU has:** price rows, tax class, `discountable`, and later stock.
- **Append-only rows schedule price changes and keep their history,** without a higher-priority list that would distort gross-at-standard reports.
- **Business date, not calendar date.** With a 04:00 cut-off, a sale at 01:30 belongs to the day before, and so does its price.
- **Refusing ties at setup keeps resolution deterministic** with no hidden order between dimensions.
- **A fixed component that follows its SKU's price** keeps a pass-through fee such as a caddie fee right in every bundle when the fee changes.
- **Weights from catch-all standard prices** give one split for every customer group, so the same bundle always divides the same way.

## Options not taken

- **A `holes` price dimension** (the earlier POS design). Bundles of 18 + 9 would need dimension values on each component.
- **Editable price rows with a history in `audit_log`.** Scheduling a change would still need someone to edit it on the day.
- **A fixed order of dimensions to break ties.** It works, but the result depends on a rule that staff setting prices cannot see.
- **A stored fixed amount on each bundle component.** Every bundle would have to be edited when the caddie fee changes.
