# POS module design

The POS module (`@repo/pos`), built on the platform core (`@repo/core`, `docs/design/platform.md`). It knows nothing about golf: golf, a restaurant or a shop extends it through the POS extension points (section 4). Built from the golf POS design v5 and from what the live staging app does (its screens and its JavaScript bundle, 2026-12-30). The server code and database were not seen.

"The POS" means this module; "the platform core" means `@repo/core`. Tenants, stores (with their holiday calendars), terminals, parties and their customer and staff roles, logins, permission roles and the audit log belong to the platform core (parties: ADR 0007) and are listed here only because the POS uses them. Terms follow `GLOSSARY.md`; the review that settled them is ADR 0006, and offline is ADR 0005.

## 0. What the current app already does

Kept in the POS:
- **Offline-first.** Each action gets a client UUID, waits in a local queue (IndexedDB), is sent in order under a browser lock, and comes back `sent` or `refused`. Logout is blocked while actions are unsent.
- **Split payment.** One payment can pay several orders, with several tenders (cash, card, GCash, Maya, bank), a reference number, cash received and change.
- **Roles as permission sets:** register, starter, void, discount, reports, prices, staff.
- **Price books** with start and end dates, weekdays, a time window and a priority, with the standard book as fallback.
- **Shifts** with opening cash and a counted close.
- Prices are snapshotted: "Passports already made keep their price."

Golf-bound, so it moves out of the POS:
- The order (passport) needs a player.
- Charge types are a fixed list: green fee, cart, user's fee, caddie, insurance, environmental, food, pro shop, misc, pass, discount.
- Prices are keyed by player type and holes.

Missing:
- No item catalogue in use. Food and pro shop lists are empty, so staff type the amount from a paper slip.
- A discount is a bare amount on the order, with no type, ID or reason.
- "Remove a charge" is the only correction. No refund after payment was found.
- No receipt numbering was found.
- Amounts are decimal pesos, rounded to centavos in the client.

## 1. Rules for the POS

1. The POS never names a business concept. Golf words exist only in the golf module.
2. Money is integer minor units (centavos). One currency per tenant: every store of a tenant uses it.
3. Money records are append-only. A paid order is never edited; corrections are new linked records.
4. Every command carries a client UUID, so retries and offline replays happen once.
5. The server decides. The device can compute a preview offline, but the server's validation is final, and a refused action is shown to staff. Money already taken is never refused (section 3).
6. Modules extend the POS only through the points in section 4.

## 2. Core entities

**Setup (platform core, `@repo/core`)**
- `tenant`: one business. Every entity below belongs to exactly one tenant, and isolation between tenants is enforced by row-level security (`docs/design/multi-tenancy.md`).
- `store`: one location of a tenant. Timezone, tax settings, business date cut-off, holiday calendar. The currency is the tenant's.
- `terminal`: a device at one store, its code, its document number series, assigned drawer.
- `party`: a person or an organisation the tenant deals with. Names, contacts, addresses and tax ID numbers belong to the party, not to a role.
- `staff`: a person party's staff role in one tenant, `active` or `ended`, with a `role` (a set of permissions), the stores it may use, a staff PIN and, for an approver, an offline PIN (section 3). Staff sign in at a paired terminal with the staff PIN; a `login` (the platform-wide sign-in) is needed only for the dashboard. Ending the role revokes both PINs and refuses any action signed after the end time. A caddie is a golf `caddie` role, not staff. An append-only `audit_log`.
- Reading ID numbers (senior, PWD, tax) on a party needs the `party.view_ids` permission.
- `tenant_modules`: which modules are on for the tenant.

**Catalogue** (decisions: ADR 0009)
- `category`: one flat list per tenant (green fees, carts, food, pro shop, fees). Reports group by it.
- `product`: a name and one category, with one or more `sku` rows. A variant is a plain label on the SKU ("18 holes", "Large"), with no option axes.
- `sku`: a code (unique per tenant, never changed), a variant label, an optional barcode (unique among active SKUs), a tax class, an optional unit cost, and the flags `discountable`, `sold_alone` (false for an add-on) and `open_price`. Every SKU sells at every store of the tenant.
- `tax_class`: a key and a name per tenant (`vatable`, `exempt`, `zero_rated`). Its rates come in step 4.
- `channel`: a key and a name per tenant, starting with `counter`.
- Products and SKUs are archived, never deleted: an archived SKU leaves the register and price setup, and past lines still point to it.
- `discountable = false` for anything a discount must never reduce: pass-through fees paid out to someone else (a caddie fee), gift cards and store credit, government fees. No discount, manual or automatic, touches such a line, and a bill discount skips it.
- `modifier_group` (for example size or add-ons) with choices. Required or optional, with min and max picks. Each choice points to a SKU (an add-on, such as "Extra rice"), so its price, tax class and `discountable` flag are that SKU's. The line stores each choice's price, and a line discount applies to the line's net, discountable choices included.
- `bundle`: a SKU that expands into component lines, each a SKU with a quantity. A bundle contains no bundle, and its components never change once it is set up: a new set of components is a new bundle SKU. Each component is priced one of two ways:
  - `fixed`: charged at its own SKU's resolved price at the line's service time, for pass-through parts such as a caddie fee, so a fee change reaches every bundle. Fixed components are normally also not discountable.
  - `share`: the rest of the bundle price (bundle price − all fixed amounts), split across the share components with `splitByWeights()`, weighted by each one's catch-all standard price × quantity on the sale's business date; the last takes the remainder.
  - So only the business's own items absorb the bundle saving. A bundle with no share component, or whose share weights are all 0, is refused when it is set up. So is a bundle whose price is below its fixed parts at today's prices, and a sale is refused if a later price change makes that true.
- An unused bundle component (a cart not taken) can be credited on its own, at the amount stored on its line, unless the bundle is marked `all_or_nothing`, which allows only crediting the whole bundle.
- Open-price SKU (`open_price`), one or more per category, for items not yet listed. Staff type its price, with a note and the `price.open` permission. A listed SKU's price is never overridden at the sale: a lower price is a discount.
- A SKU declares what it needs: a customer rule (`none`, `any`, or `person`: the order's customer must be a person party), a resource kind (section 4), and an attribute schema.

**Prices**
- `price_list`: a name, a priority, valid dates, days (Monday to Sunday, and `holiday`), a time window, an optional list of stores, and active or not. Matches what the app calls price books. On a date in the store's holiday calendar, only lists whose days include `holiday` match; its real weekday does not.
- A list's header can be edited, recorded in `audit_log`, and affects only later sales. A list is archived, never deleted.
- Exactly one list per tenant is `standard`: always active, lowest priority, every store; its flag, priority and stores cannot change. It must have a row with no dimensions for every sellable SKU that is not open-price, in force on the sale's business date, or the SKU cannot be sold. Rows with dimensions in it are optional. An open-price SKU's standard price is the price entered.
- `price_row`: SKU, price, `effective_from` (a business date), and optional customer group and channel. A row is never edited: a change is a new row with a later `effective_from`, and the row in force is the latest one on or before the sale's business date. A price row stores the price the customer sees; the tenant setting `prices_include_tax` (true by default, confirmed by the accountant in step 4) says whether tax is inside it.
- In one list, a row is refused if another row for the same SKU could match the same sale with equal specificity: neither's dimensions are a subset of the other's, and their values do not conflict. A member row and a takeout row tie for a member's takeout, so the list needs a member-and-takeout row.
- Valid dates, `effective_from`, days and holidays compare against the business date of the line's service time. The time window compares against the store's local clock, and crosses midnight when its end is before its start; its days then apply to the day it starts. A list with no window matches all day.
- Every change to the catalogue, a price list, a price row or a holiday bumps the tenant's `price_data_version` in the same transaction. Terminals sync to a version, and a line records the version it was priced on.
- Resolution: take the active lists that match the store, date, day and time; skip any with no matching row; take the highest priority; within it, the most specific row; on a tie, the newest list. Priority decides across lists: a member row in a low-priority list loses to an all-groups row in a higher one, so a promo list that should keep the member price carries a member row. The standard list always matches, so a sellable SKU always has a price.
- The time used is the line's service time (a tee time, an appointment), or the time of sale.

**Customers (optional on an order)**
- `customer` (platform core): a party's customer role, holding its one customer group (member, staff, tourist and so on). A module's customer group resolver (section 4) may decide the group instead; while it does, staff cannot set the group by hand. With no resolver result, the group on the customer role applies, or else the tenant's default. Either kind of party can be a customer, so a company can hold a house account or organise an event. Name, contact and the tax ID numbers used for discounts come from the party.
- Every customer reference in the POS (an order's customer, a house account, a store credit holder, an order group's organiser) names the customer role, not the party.
- `house_account` (POS for now; may move, see `docs/design/platform.md` section 4): its customer, credit limit and a `house_account_ledger` (charge, payment, reversal, manual entry). The balance is their sum.
- `house_account_signer`: house account, person party, an optional limit of the signer's own, dates. A person holder is a signer from the start; anyone else, dependants and nominees included, is added by hand. An organisation's account cannot be charged until a signer is added. A "works for" relationship does not let a person charge the account.
- A charge records the signer party or, for a guest, a typed name, and an approver when it goes over the account's or the signer's limit.
- `entitlement`: the right to use given SKUs, in a date range, optionally N times. It covers passes, memberships and prepaid packs. Each use is a row, restored when the line is voided or credited.
- A line an entitlement covers has unit price 0, keeps its standard price snapshot and records its use. Reports show it as covered by entitlement, apart from the savings groups: the money was counted when the pass was sold. A counted entitlement is used only online (section 3).

**Orders**
- `order`: number, optional customer, optional order group, channel, status `open`, `paid` or `void`, attributes (validated against the order type's schema), a version number.
- The order number is the terminal's code and a counter kept on the device (`FD1-00153`), so an order opened offline has one at once. It is not a legal document, so gaps are allowed. A module's own numbers, such as a pre-printed passport number, are order attributes.
- An order may carry an external ID, typed by staff, that one open order of the tenant holds at a time (`docs/adr/0029-order-external-id.md`).
- `order_group`: a named set of orders (a table, a flight, an event) with an optional organiser, a customer that may be a person or an organisation. Its orders can be paid together and listed on one statement.
- Adding a line does not check the order's version. Paying, voiding or moving a line, splitting, discounting and voiding the order do, and a stale one is refused. A line for an order that is already paid or void goes on a new linked order of the same type and customer, flagged for staff.
- `order_line`: SKU, quantity, chosen modifier choices with their prices, attributes (validated against the SKU's schema), resource reference, posted by, standard price snapshot (the standard price list's price), unit price snapshot (the price charged), the price row used, the price data version the device used, discounts, tax class, VAT, net.
- `adjustment`: a discount, service charge or rounding, on a line or on the order. Each has a source: `manual` (staff applied it) or `promo_rule` (section 2, Promotion rules). A promo price is not an adjustment: it changes the unit price, and its saving is standard price − unit price.
- Math order: price × quantity, then discounts, then service charge on the net, then tax extracted or added. Each step rounds half up once. Shares from a split or a partial credit divide the stored amounts; the last share takes the remainder.

**Discounts**
- A discount is always an adjustment, never an edited price, so the original price, the discount and the net all stay visible.
- `discount_type`: name, rule (percent or amount), maximum (percent and amount), `stacking` (`exclusive` or `stackable`), `priority`, whether it needs a holder name and ID (senior, PWD), and whether it is holder-only.
- `role_discount_limit`: role × discount type × maximum percent (a cashier up to 10%). Above the role's limit or the type's maximum, and for any custom amount, the discount needs a manager PIN.
- Every discount records `applied_by`, and `approved_by` when a PIN was needed.
- A bill discount is one discount of a `discount_type` on the whole order, stored as one adjustment per line that takes it, all sharing an `adjustment_group_id`. It is spread across those lines in proportion to their net, with `splitByWeights()`. Each line runs the stacking rule below, so a line that already has an exclusive discount skips an exclusive bill discount, and the device shows why.
- A line's net never goes below zero: such a discount is refused. A discount that takes a line below its unit cost needs a manager PIN.
- Stacking, one fixed rule: on one line, at most one exclusive discount applies, the one with the highest priority. Stackable discounts then apply in priority order, each on the net left by the one before. The device shows staff which discount was not applied and why.
- Senior or PWD on top of a promo price: a tenant setting holds the rule, either applied to the promo price or the better of the two for the customer. **The accountant picks it before launch;** until then the setting is empty and such a sale needs a manager PIN.
- A refund reverses each discount in proportion to what it credits (section 2, Corrections).

**Promotion rules (open decision)**
- Price lists already cover promos by time, date, weekday and customer group.
- Buy-X-get-Y, spend thresholds, promo codes with use limits, and two promos on one line are not covered. If the business needs them, the POS adds one small rule type, not a promotion engine:
  - `promo_rule`: a condition (items bought: SKU or category, minimum quantity, minimum spend; optional code; dates; customer group), a reward (percent or amount off, on the matching lines, the cheapest matching line, or the order), `stacking` and `priority` like a discount type, and optional use limits (total, per customer) counted in `promo_rule_uses`.
  - Rules are checked when a line is added or removed. A reward is an adjustment with source `promo_rule`, removed again when its condition stops holding.
- **The owner decides whether to build it.** None of it is built until then. Without it, these promos are run as manual discounts with a reason.

**Changing an order**
- A line on an order with no allocations can be voided (with a reason), split by quantity or amount, or moved to another open order. A part-paid order accepts new lines only. A paid or void order is locked.
- An order can be voided (with a reason) only while it has no allocations. Anything else is corrected with a credit order.
- A line with a holder-only discount (senior, PWD) stays on that holder's order.
- A senior or PWD discount keeps its own copy of the holder's name and ID number, the legal record. Its link to a party is optional.

**Payments**
- `tender_type` is configuration: cash, card, e-wallet, bank, house account, store credit, or a custom one. Each says whether it opens the drawer, needs a reference, can give change, and can take tips.
- `payment`: kind (`sale`, `refund`, `deposit`, `correction`, `paid_in`, `payout`), tender, signed amount, tendered, change, reference, shift, `entered_by`, `occurred_at`.
- `allocation` (payment, kind `charge` or `tip`, signed amount, target: exactly one of an order or a house account payment). One payment can pay many orders, and an order can take many payments.
- Tips are allocations of kind `tip`. They are outside sales and tax and do not count toward the paid total.
- An order is `paid` in the same transaction where its `charge` allocations equal its total.
- Invariant, for `sale`, `refund`, `deposit` and `correction`: payment amount = its allocations + its store-credit movements.
- `paid_in` and `payout` have no allocations. Each carries a reason and a payee category (a caddie, a supplier).
- A payment taken offline is never refused (section 3).

**Store credit**
- `store_credit`: code, holder (a customer, which may be an organisation such as an event organiser, or none for a bearer credit), source (deposit, voucher, gift card, rain check, overpayment), expiry.
- `store_credit_movement`: `issue`, `redeem`, `reverse_redeem`, `refund_out`, `expire`. Each has an optional payment ID. The balance is their sum and never goes below zero. A redeem equals the store-credit tender's allocations, and needs a connection (section 3).

**Corrections**
- Refund or wrong charge on a paid order: a credit order with negative lines linked to the original lines, with a reason and an approver. It cannot credit more than what is left on a line. Discount and tax reverse in proportion. Credit orders and refunds need a connection.
- On a part-paid order, the credit order is first netted against the original order's unpaid balance, by a `correction` payment of amount 0 in the current shift with two allocations that sum to 0. Only an excess is refunded.
- The refund payment targets the credit order and is split across the original payments, newest first, each capped at what it allocated to the original order less refunds already linked to it. It returns on the original tender unless an approver chooses another.
- Exchange: a return line plus a new line, then collect or refund the difference.
- Wrong tender: a correction pair (reverse, then re-enter) with `corrects_payment_id`. A closed shift's count is never changed; its report shows the correction as a note.

**Shifts and day end**
- `shift`: terminal, accountable staff, opening float, opened and closed time. One open shift per terminal. Other staff may take payments in it, each recording `entered_by`. A handover is a close and count, then a new shift. A shift can close offline: the count goes with the terminal's queue.
- Expected cash = float + cash sales − cash refunds + paid in − payouts. Corrections of closed shifts are left out.
- Blind count, variance and reason. A closed shift is immutable. Open orders carry over.
- Business reports use the business date: `occurred_at` in the store's timezone, moved back by the store's cut-off. Cash reports use the entering shift.
- `business_day`: store, business date, `open` or `closed`. Closing needs a connection and every shift of that date closed. It lists each terminal with unsent actions and when it was last seen, and a manager can close anyway. An entry for a closed business day shows in the prior period block of the next open one; the closed day's report never changes.
- `tender_batch` per card or e-wallet batch: expected, bank amount, difference, reason.

**Documents**
- A sales invoice is issued for each order when it is paid, listing its lines and the payments allocated to it, and a credit note for each credit order. A payment gets no document of its own. The accountant confirms this against BIR rules.
- Numbers come from a gapless series per terminal, which the terminal issues itself, online or offline, so they never clash. The server refuses a number out of sequence. Numbers a wiped device never sent are recorded as a cancelled range with a reason. Reprints are marked as copies.
- A document copies the name, address and TIN it prints when it is issued. Editing the party later changes no issued document.
- An invoice line prints the original price, each discount's name and the amount saved; the invoice ends with the total saved.

**Reports**
- Sales are reported as gross (at standard price), then savings in three groups kept apart: promo prices, promo rules and manual discounts (each by discount type), then lines covered by entitlements, then net.
- Manual discounts are also reported per staff member who applied them and per approver. This is the main check against abuse.
- Offline approvals are reported to each approver. Lines priced on price data the device had not yet synced, and refused actions until each is resolved, have their own reports.
- The document layout and legal fields are store configuration. Philippine BIR rules need an accountant.

**Stock (optional per SKU)**
- `stock_movement`: receive, sale, return, adjust, transfer. On hand is the sum. Selling below zero warns and is allowed.

## 3. Offline

Decision and reasons: ADR 0005, which replaces the paper-slip fallback in v5.

- Keep the app's design: a local action log with client UUIDs, sent in order, each answered `sent` or `refused`.
- The queue belongs to the terminal's credential, not to a staff session. A cashier can close a shift and log out with actions unsent; only unpairing a terminal with unsent actions is blocked.
- The device keeps a copy of the catalogue, prices, open orders and the open shift, and replays waiting actions on it. Its copy of active customers is slim: name, customer group as already resolved, member number and house account status, with no ID numbers or addresses. A customer added offline creates the party, its person row and the customer role under client IDs.
- **Staff PIN offline.** The terminal checks a staff PIN against a verifier under a non-extractable WebCrypto key. Five wrong tries lock that staff member on that terminal.
- **A lost terminal resets the PINs it held.** A non-extractable key cannot be copied off the device, but whoever holds the device can still call it, outside the app and its five-try lock, and try every PIN of 4 to 6 digits in minutes. A staff PIN works at every paired terminal, so revoking a terminal forces a new staff PIN for every staff member whose verifier it held, and revokes the offline PINs it held. Until a staff member sets a new PIN, they cannot sign in at any terminal.
- The terminal numbers its own documents and orders (section 2), so offline numbers never clash.
- **Online only:** redeeming store credit, charging a house account, using a counted entitlement, credit orders and refunds, booking or moving into a resource slot, and opening or closing a business day.
- **Offline too:** opening orders, adding lines, voiding lines on an order with no allocations, cash payments, unlimited entitlements, discounts within the role's limit, approvals by offline PIN, checking in or starting an existing booking, and closing a shift.
- Tenders that need a network (card, e-wallet) are taken as "reference to confirm" while offline and reconciled at day end.
- **Money already taken is never refused.** A payment is always recorded in its shift. What it cannot allocate, because the order was paid or voided meanwhile, is issued as store credit to the order's customer, or to the bearer, and is a refused action.
- **A price the device had not yet synced is flagged, not refused.** The server accepts the line's snapshot when the price data version it used was the newest the device had synced, and never changes it. A version older than the device's own last sync is a client bug and is refused.
- **Offline PIN.** An approver sets a second PIN, valid only for offline approvals. The device keeps its verifier, under a non-extractable WebCrypto key, only for staff with that approval at that store. Whoever holds the device can try every PIN of 4 to 6 digits in minutes, so it must give no online approval. Revoking the terminal revokes its offline PINs. The server checks each approval again on arrival.
- The server refuses what breaks an invariant. Staff see each refused action and resolve it.

## 4. Extension points

A module is a package that registers these. The POS calls them and stores their data on its own records.

| Point | What a module supplies | Golf | Restaurant | Retail | Salon |
|---|---|---|---|---|---|
| Resource kind | A bookable thing with capacity and states | Tee slot, cart, caddie | Table | none | Chair, staff time |
| Line attributes | A schema per SKU | Holes, cart no., caddie no. | Seat, course, notes | Serial no. | Stylist |
| Customer rule | Each SKU's rule: `none`, `any` or `person` | Green fee, cart, caddie, insurance: `person` | `none` | `none` | `any` |
| Customer group resolver | A rule that decides a customer's group, overriding the customer role's | Highest-priority active membership category | none | none | none |
| Line hooks | Validate on add; react on add, split, void and pay | Release a tee slot on void | Send to the kitchen | Reserve stock | Book the time |
| Order types | Named presets: channel, an order attribute schema (some fields searchable), and a check that can block payment with a message | Passport | Dine-in, takeout | Quick sale | Appointment |
| Module tables | Its own tables that reference POS orders and lines and core terminals; never the other way | Rounds, round lines, loans, outlets, caddies, memberships | Tables, courses | none | Appointments |
| Screens | Extra screens and report sections | Bookings, Starter | Tables, kitchen | none | Calendar |

A resource kind's capacity is checked online: booking or moving into a slot needs a connection, and checking in or starting an existing booking works offline.

The POS's own screens: Register (orders and payment), Catalogue, Prices, Customers, Shifts, Reports, Staff.

## 5. Golf as a module

| Today | In the POS |
|---|---|
| Passport | Order of type "Passport"; the green fee SKU's customer rule is `person` |
| Weekday or weekend tick box | Price lists by day, with `holiday` from the store's holiday calendar (platform core) |
| Monthly promo | A price list with a date range |
| Flight | An order group of one passport per player |
| Fairway towel, lost passport ₱3,500 | Ordinary SKUs |

The rest of the paper passport lives only in the golf module, through the extension points:

| Paper passport | Golf module |
|---|---|
| Passport no. | Searchable attribute on the Passport order type: `yymmdd-xxx`, the business date and a counter that starts at 001 each day. Unique per tenant. Which terminal issues it offline is open |
| Pre-printed serial on the paper | Optional searchable attribute on the Passport order type |
| Bag tag no. | The Passport's external ID: issued by the master caddie at the caddie house, entered when the passport is released. Searchable, unique among open passports, since tags are reused. The system never generates it |
| Check in by, check out by | Read from the platform core's audit log; no new field |
| Golfer's Lounge, Tee House #5, Tee House #13 | Module `outlet` table mapping terminals to outlets; the outlet shows on reports through a module report section |
| OS no. and SIG per food line | Line attributes on food SKUs: slip number, sign-off |
| Locker key # | Module `loan` table (number, out, returned, lost). The Passport payment check blocks payment while a key is out; marking it lost posts the lost-key SKU |
| Caddie name / # | The round's caddie: a golf `caddie` role on a person party (caddie number, status, whether the fee passes to them). A caddie does not sign in |
| Caddie rating | Round attribute |
| Player | A person party, the customer of the round's lines (customer rule `person`). An organisation can still pay for the round through an order group or a house account |
| A round's green fee, cart, caddie and fee lines | Module `round_line` table (round, order line) with composite foreign keys. Line attributes hold only plain values, such as the cart number |
| Charge types | SKUs: green fee, cart, user's fee, caddie, insurance, environmental fee |
| Player type | Customer group |
| Club membership | Golf `membership` (holder party, number, category, status, dates; covered people linked by party relationship). Each category names a customer group and a priority; the customer group resolver gives a covered customer the group of their highest-priority active category |
| Price books with holes | Holes as SKU variants (green fee 9, green fee 18; the same for cart, caddie and insurance), priced in price lists by customer group |
| 27 and 36 holes | Bundles: 18 + 9, and 18 + 18 |
| A golf package (green fee, cart, caddie, user's fee, insurance) | Bundle: caddie fee `fixed` and not discountable, the club's own items `share`; an unused cart is credited on its own |
| Unlimited green fee pass | Entitlement covering the green fee SKUs |
| Tee sheet and starter | Golf screens on the tee slot resource |
| Food, pro shop, misc | Normal catalogue items, sellable on any order, including one with no customer |

Golf rules from v5 stay in the module: round states, no-show, extension 9 to 18, rain stop, and caddie fee as payable.

## 6. Build order

1. Catalogue and prices (ADR 0009): the platform core's tenancy tables, holiday calendar and time and ID types; the POS catalogue and price types with `resolvePrice` and `resolveBundle`; the first migration in `@repo/db` with RLS and the isolation tests. Then 1b: API routes, dashboard screens, and a generic CSV import of the catalogue and price lists. The club's file is made from the staging app when needed and kept in `local/`; tests and seeds use made-up prices.
2. Orders and lines with an optional customer, and a quick sale for shop and food.
3. Payments with allocations; the app's split payment moves onto them.
4. Typed discounts, tax classes and document numbering. Confirm the rules with an accountant first.
5. Credit orders, refunds and tender correction.
6. Shift reports, business days and tender batches.
7. Store credit, house accounts and entitlements.
8. Extension points; golf moves into its module.
9. Optional stock.

## 7. Open inputs

- **Accountant:** VAT inclusive or exclusive, senior and PWD discount rules, senior or PWD on top of a promo price, BIR format for the sales invoice per order and the credit note, tax on deposits and on store credit issued from an overpayment, caddie fees.
- **Owner:** refund, rain and no-show policy; who may approve voids and discounts; the discount limit for each role; whether to build promotion rules (buy-X-get-Y, spend thresholds, promo codes).
- **Developer:** compare this with the real server and database.
- **Platform:**
  - Where resource kinds live: in the POS, or in a bookings module.
  - Where house accounts live (`docs/design/platform.md` section 4).

## Left out

Multi-currency within one tenant, stock transfers between stores, purchasing, loyalty points, a general promotion engine (only the small rule type above, if the owner wants it), a general ledger, a kitchen display.
