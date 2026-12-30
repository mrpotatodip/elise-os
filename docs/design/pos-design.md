# POS module design

The POS module (`@repo/pos`), built on the platform core (`@repo/core`, `docs/design/platform.md`). It knows nothing about golf: golf, a restaurant or a shop extends it through the POS extension points (section 4). Built from the golf POS design v5 and from what the live staging app does (its screens and its JavaScript bundle, 2026-12-30). The server code and database were not seen.

In this document, "the core" means the POS's own generic part, as opposed to a business module such as golf. Tenants, stores, terminals, staff, roles, customers and the audit log belong to the platform core and are listed here only because the POS uses them.

## 0. What the current app already does

Kept in the core:
- **Offline-first.** Each action gets a client UUID, waits in a local queue (IndexedDB), is sent in order under a browser lock, and comes back `sent` or `refused`. Logout is blocked while actions are unsent.
- **Split payment.** One checkout can pay several bills, with several tenders (cash, card, GCash, Maya, bank), a reference number, cash received and change.
- **Roles as permission sets:** register, starter, void, discount, reports, prices, staff.
- **Price books** with start and end dates, weekdays, a time window and a priority, with the standard book as fallback.
- **Shifts** with opening cash and a counted close.
- Prices are snapshotted: "Passports already made keep their price."

Golf-bound, so it moves out of the core:
- The bill (passport) needs a player.
- Charge types are a fixed list: green fee, cart, user's fee, caddie, insurance, environmental, food, pro shop, misc, pass, discount.
- Prices are keyed by player type and holes.

Missing:
- No item catalogue in use. Food and pro shop lists are empty, so staff type the amount from a paper slip.
- A discount is a bare amount on the bill, with no type, ID or reason.
- "Remove a charge" is the only correction. No refund after payment was found.
- No receipt numbering was found.
- Amounts are decimal pesos, rounded to centavos in the client.

## 1. Rules for the core

1. The core never names a business concept. Golf words exist only in the golf module.
2. Money is integer minor units (centavos). One currency per store.
3. Money records are append-only. A paid order is never edited; corrections are new linked records.
4. Every command carries a client UUID, so retries and offline replays happen once.
5. The server decides. The device can compute a preview offline, but the server's validation is final, and a refused action is shown to staff.
6. Modules extend the core only through the points in section 4.

## 2. Core entities

**Setup (platform core, `@repo/core`)**
- `tenant`: one business. Every entity below belongs to exactly one tenant, and isolation between tenants is enforced by row-level security (`docs/design/multi-tenancy.md`).
- `store`: one location of a tenant. Currency, timezone, tax settings, business date cut-off.
- `terminal`: a device at one store, its document number series, assigned drawer.
- `staff`: a person's membership in one tenant, with a `role` (a set of permissions) and the stores it may use. An append-only `audit_log`.
- `tenant_modules`: which modules are on for the tenant.

**Catalogue**
- `product` has one or more `sku` rows (variants: size, colour). A SKU has a code, an optional barcode, a tax class, a station (counter, kitchen, bar), an optional unit cost, and a `discountable` flag.
- `discountable = false` for anything a discount must never reduce: pass-through fees paid out to someone else (a caddie fee), gift cards and store credit, government fees. No discount, manual or automatic, touches such a line, and a bill discount skips it.
- `modifier_group` (for example size or add-ons) with choices that can change the price. Required or optional, with min and max picks.
- `bundle`: a SKU that expands into component lines. Each component is priced one of two ways:
  - `fixed`: a set amount that never changes, for pass-through parts such as a caddie fee. Fixed components are normally also not discountable.
  - `share`: the rest of the bundle price (bundle price − all fixed amounts), split across the share components in proportion to their standard prices with `splitByWeights()`; the last takes the remainder.
  - So only the business's own items absorb the bundle saving. A bundle whose price is below the sum of its fixed amounts is refused when it is set up.
- An unused bundle component (a cart not taken) can be credited on its own, at the amount stored on its line, unless the bundle is marked `all_or_nothing`, which allows only crediting the whole bundle.
- Open-price SKU per category, for items not yet listed. Needs a note and the price-override permission.
- A SKU declares what it needs: customer required or not, a resource kind (section 4), and an attribute schema.

**Prices**
- `price_list`: a name, a priority, valid dates, weekdays, a time window, and active or not. Matches what the app calls price books.
- `price_row`: SKU, price, and optional dimension values (customer group, channel, or module dimensions such as holes).
- Resolution: among active lists that match the date and time, take the highest priority, then the most specific row, then the newest list. A missing price blocks the line.
- The time used is the line's service time (a tee time, an appointment), or the time of sale.

**Customers (optional on an order)**
- `customer` (platform core): name, group (member, staff, tourist and so on), contact, tax ID numbers for discounts.
- `account` (POS for now; may move, see `docs/design/platform.md` section 4): credit limit and an `account_ledger` (charge, settlement, reversal, adjustment). The balance is their sum.
- `entitlement`: the right to use given SKUs, in a date range, optionally N times. It covers passes, memberships and prepaid packs. Each use is a row, restored when the line is voided or credited.

**Orders**
- `order`: number, optional customer, optional `group_id` (a table, a flight, an event), channel, status `open`, `paid` or `void`, attributes (validated against the order type's schema), a version number.
- `order_line`: SKU, quantity, chosen modifiers, attributes (validated against the SKU's schema), resource reference, posted by, standard price snapshot (the standard price list's price), unit price snapshot (the price charged), the price row used, discounts, tax class, VAT, net.
- `adjustment`: a discount, service charge or rounding, on a line or on the order. Each has a source: `manual` (staff applied it) or `promo_rule` (section 2, Promotion rules). A price list promo is not an adjustment: it changes the unit price, and its saving is standard price − unit price.
- Math order: price × quantity, then discounts, then service charge on the net, then tax extracted or added. Each step rounds half up once. Shares from a split or a partial credit divide the stored amounts; the last share takes the remainder.

**Discounts**
- A discount is always an adjustment, never an edited price, so the original price, the discount and the net all stay visible.
- `discount_type`: name, rule (percent or amount), maximum (percent and amount), `stacking` (`exclusive` or `stackable`), `priority`, whether it needs a holder name and ID (senior, PWD), and whether it is holder-only.
- `role_discount_limit`: role × discount type × maximum percent (a cashier up to 10%). Above the role's limit or the type's maximum, and for any custom amount, the discount needs a manager PIN.
- Every discount records `applied_by`, and `approved_by` when a PIN was needed.
- A bill discount is spread across the order's discountable lines in proportion to their net, with `splitByWeights()`.
- A line's net never goes below zero: such a discount is refused. A discount that takes a line below its unit cost needs a manager PIN.
- Stacking, one fixed rule: on one line, at most one exclusive discount applies, the one with the highest priority. Stackable discounts then apply in priority order, each on the net left by the one before. The device shows staff which discount was not applied and why.
- Senior or PWD on top of a promo price: a tenant setting holds the rule, either applied to the promo price or the better of the two for the customer. **The accountant picks it before launch;** until then the setting is empty and such a sale needs a manager PIN.
- A refund reverses each discount in proportion to what it credits (section 2, Corrections).

**Promotion rules (open decision)**
- Price lists already cover promos by time, date, weekday and customer group.
- Buy-X-get-Y, spend thresholds, promo codes with use limits, and two promos on one line are not covered. If the business needs them, the core adds one small rule type, not a promotion engine:
  - `promo_rule`: a condition (items bought: SKU or category, minimum quantity, minimum spend; optional code; dates; customer group), a reward (percent or amount off, on the matching lines, the cheapest matching line, or the order), `stacking` and `priority` like a discount type, and optional use limits (total, per customer) counted in `promo_rule_uses`.
  - Rules are checked when a line is added or removed. A reward is an adjustment with source `promo_rule`, removed again when its condition stops holding.
- **The owner decides whether to build it.** Without it, these promos are run as manual discounts with a reason.
- A line on an order without payments can be voided (with a reason), split by quantity or amount, or moved to another open order. A part-paid order accepts new lines only. A paid or void order is locked.
- A line with a holder-only discount (senior, PWD) stays on that holder's order.

**Payments**
- `tender_type` is configuration: cash, card, e-wallet, bank, account, store credit, or a custom one. Each says whether it opens the drawer, needs a reference, can give change, and can take tips.
- `payment`: kind (`sale`, `refund`, `deposit`, `correction`, `paid_in`, `payout`), tender, signed amount, tendered, change, reference, shift, `occurred_at`.
- `allocation` (payment, signed amount, target: exactly one of an order or an account settlement). One payment can pay many orders, and an order can take many payments.
- Tips are allocations of kind `tip`. They are outside sales and tax and do not count toward the paid total.
- An order is `paid` in the same transaction where its allocations, tips left out, equal its total.
- Invariant: payment amount = its allocations + its store-credit movements.

**Store credit**
- `credit`: code, holder (customer, bearer, or event organiser), source (deposit, voucher, gift card, rain check), expiry.
- `credit_movement`: `issue`, `redeem`, `reverse_redeem`, `refund_out`, `expire`. Each has an optional payment ID. The balance is their sum and never goes below zero. A redeem equals the store-credit tender's allocations.

**Corrections**
- Refund or wrong charge on a paid order: a credit order with negative lines linked to the original lines, with a reason and an approver. It cannot credit more than what is left on a line. Discount and tax reverse in proportion.
- The refund payment targets the credit order and is split across the original payments, newest first, each capped at what it paid. It returns on the original tender unless an approver chooses another.
- Exchange: a return line plus a new line, then collect or refund the difference.
- Wrong tender: a correction pair (reverse, then re-enter) with `corrects_payment_id`. A closed shift's count is never changed; its report shows the correction as a note.

**Shifts and day end**
- `shift`: terminal, staff, opening float, opened and closed time.
- Expected cash = float + cash sales − cash refunds + paid in − payouts. Corrections of closed shifts are left out.
- Blind count, variance and reason. A closed shift is immutable. Open orders carry over.
- Business reports use the date of `occurred_at`. Cash reports use the entering shift.
- `settlement_batch` per card or e-wallet batch: expected, bank amount, difference, reason.

**Documents**
- Receipt, invoice and credit-note numbers come from a gapless series per terminal. Reprints are marked as copies.
- A receipt line prints the original price, each discount's name and the amount saved; the receipt ends with the total saved.

**Reports**
- Sales are reported as gross (at standard price), then savings in three groups kept apart: price list promos, promo rules and manual discounts (each by discount type), then net.
- Manual discounts are also reported per staff member who applied them and per approver. This is the main check against abuse.
- The document layout and legal fields are store configuration. Philippine BIR rules need an accountant.

**Stock (optional per SKU)**
- `stock_movement`: receive, sale, return, adjust, transfer. On hand is the sum. Selling below zero warns and is allowed.

## 3. Offline

- Keep the app's design: a local action log with client UUIDs, sent in order, each answered `sent` or `refused`.
- The device keeps a copy of the catalogue, prices, open orders and the open shift, and replays waiting actions on it.
- Offline receipt numbers come from a per-terminal block reserved while online, so they never clash.
- The server rejects what breaks an invariant (a slot already full, a credit already spent, a price that changed). Staff see refused actions and must settle each one.
- Payment tenders that need a network (card, e-wallet) are taken as "reference to confirm" while offline and reconciled at day end.

This replaces the paper-slip fallback in v5, since the app already has the queue.

## 4. Extension points

A module is a package that registers these. The core calls them and stores their data on its own records.

| Point | What a module supplies | Golf | Restaurant | Retail | Salon |
|---|---|---|---|---|---|
| Resource kind | A bookable thing with capacity and states | Tee slot, cart, caddie | Table | none | Chair, staff time |
| Line attributes | A schema per SKU | Holes, cart no., caddie no. | Seat, course, notes | Serial no. | Stylist |
| Price dimensions | Extra keys for price rows | Holes, player type | Dine-in or takeout | Price tier | Stylist level |
| Customer rule | When a customer is required | Green fee needs a player | Never | Never | Always |
| Line hooks | Validate on add; react on void and pay | Release a tee slot on void | Send to the kitchen | Reserve stock | Book the time |
| Order types | Named presets: channel, an order attribute schema (some fields searchable), and a check that can block payment with a message | Passport | Dine-in, takeout | Quick sale | Appointment |
| Module tables | Its own tables that reference core orders, lines and terminals; never the other way | Rounds, loans, outlets | Tables, courses | none | Appointments |
| Screens | Extra screens and report sections | Bookings, Starter | Tables, kitchen | none | Calendar |

The core's own screens: Register (orders and checkout), Catalogue, Prices, Customers, Shifts, Reports, Staff.

## 5. Golf as a module

| Today | In the core |
|---|---|
| Passport | Order of type "Passport", customer required by the green fee SKU |
| Weekday or weekend tick box | Day type from the holiday calendar (core) |
| Monthly promo | A price list with a date range (core) |
| Fairway towel, lost passport ₱3,500 | Ordinary SKUs (core) |

The rest of the paper passport lives only in the golf module, through the extension points:

| Paper passport | Golf module |
|---|---|
| Pre-printed passport no. | Searchable attribute on the Passport order type, unique among open passports |
| Check in by, check out by | Read from the core audit log; no new field |
| Golfer's Lounge, Tee House #5, Tee House #13 | Module `outlet` table mapping terminals to outlets; the outlet shows on reports through a module report section |
| OS no. and SIG per food line | Line attributes on food SKUs: slip number, sign-off |
| Locker key # | Module `loan` table (number, out, returned, lost). The Passport payment check blocks payment while a key is out; marking it lost posts the lost-key SKU |
| Caddie name / #, caddie rating | Round attributes |
| Charge types | SKUs: green fee, cart, user's fee, caddie, insurance, environmental fee |
| Player type | Customer group |
| Price books with holes | Price lists with a `holes` dimension |
| 27 and 36 holes | Bundles: 18 + 9, and 18 + 18 |
| A golf package (green fee, cart, caddie, user's fee, insurance) | Bundle: caddie fee `fixed` and not discountable, the club's own items `share`; an unused cart is credited on its own |
| Unlimited green fee pass | Entitlement covering the green fee SKUs |
| Tee sheet and starter | Golf screens on the tee slot resource |
| Food, pro shop, misc | Normal catalogue items, sellable on any order, including one with no customer |

Golf rules from v5 stay in the module: round states, no-show, extension 9 to 18, rain stop, and caddie fee as payable.

## 6. Build order

1. Catalogue and prices (SKU, variants, modifiers, lists and rows), with the golf prices moved in.
2. Orders and lines with an optional customer, and a quick sale for shop and food.
3. Payments with allocations; the app's checkout moves onto them.
4. Typed discounts, tax classes and document numbering. Confirm the rules with an accountant first.
5. Credit orders, refunds and tender correction.
6. Shift reports, day end and settlement batches.
7. Store credit, customer accounts and entitlements.
8. Extension points; golf moves into its module.
9. Optional stock.

## 7. Open inputs

- **Accountant:** VAT inclusive or exclusive, senior and PWD discount rules, senior or PWD on top of a promo price, BIR receipt and invoice format, tax on deposits, caddie fees.
- **Owner:** refund, rain and no-show policy; who may approve voids and discounts; the discount limit for each role; whether to build promotion rules (buy-X-get-Y, spend thresholds, promo codes).
- **Developer:** compare this with the real server and database.

## Left out

Multi-currency within one store, stock transfers between stores, purchasing, loyalty points, a general promotion engine (only the small rule type above, if the owner wants it), a general ledger, a kitchen display.
