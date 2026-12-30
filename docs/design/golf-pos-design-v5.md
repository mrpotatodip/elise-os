# Golf POS design, v5

Scope: one club, one site, currency PHP. A generic POS core with golf details layered on top. Written from the screens only; the code and database have not been seen.

## 1. Catalogue
- `product` (name, category) has one or more `sku` rows (size, colour). Rounds are one SKU per hole count (`ROUND-9`, `ROUND-18`).
- Each SKU declares: `requires_player`, `requires_round`, `tax_class`, eligible discount types, `station` (counter, kitchen), `track_stock`.
- One "open amount" SKU per category covers unlisted items. It needs a note and the override permission.
- Service charge, if the club levies one, is its own SKU with its own tax class. A per-station flag adds it automatically, computed on net after discount; removing it needs the discount permission. Day end totals it for distribution to staff.
- A package SKU (fee, cart, caddie, lunch) expands into component lines, each with its own price share, tax class and station.

## 2. Prices
- `price` = SKU x player type x day type (weekday, weekend/holiday) x optional promo window, with effective dates.
- Precedence: pass entitlement, then a running promo, then the standard price. The holiday calendar sets the day type.
- `pass`: player, type, valid from and to, covered SKUs, optional round count with `pass_use` rows. Selling a pass is a normal line. A covered line is priced by the pass and records `pass_id`; the count is consumed in the same transaction and restored on void or credit.
- Rounds are priced by tee date and time, goods by time of sale. A blank price blocks the line.

## 3. Money
- Integer centavos. Prices include VAT.
- Each line stores quantity, unit price, price row used, discount, net, tax class and VAT amount. Posted amounts are never recomputed.
- Order: unit price x quantity, then discount, then VAT extracted from the net. Each step rounds half up once. Tab total is the sum of line nets.
- Any split or partial credit divides the stored amounts in proportion; the last share takes the remainder, so shares always sum to the original.

## 4. Tabs
- `tab`: optional player, optional `group_id` (flight or table). Stored status is `open`, `paid` or `void`.
- A shop sale or a non-player table is a tab with no player. A flight is one tab per player, linked by `group_id`.
- `event` (tournament, corporate day): organiser, optional organiser ledger account, its tabs. One payment or ledger charge can allocate across any number of them, and one statement or receipt lists them.
- A tab, credit tabs included, becomes `paid` in the same transaction that makes its allocations equal its total. Allocations can never exceed the total in size. Settlement is tracked per tab, never per line.
- A tab with no allocation can have lines added, voided, split or moved. A part-paid tab accepts new lines only; existing lines are locked. A paid or void tab is locked. A tab with allocations cannot be voided.
- Split line: divide one unpaid line into quantity or amount shares (a shared pitcher), then move each share. Moved and split lines keep their price snapshot and `round_id`.

## 5. Payments
- `payment`: kind (sale, refund, deposit, correction, payout), tender (cash, card, e-wallet, member charge, credit), signed amount, tendered, change, reference, shift, `occurred_at`.
- `allocation` (payment, signed amount, target): the target is exactly one of a tab or a member ledger settlement, enforced by a check constraint. One payment can settle many tabs; one tab can take several payments, by any payer.
- Invariant: payment amount = sum of its allocations + sum of its signed `credit_movement` rows (issue positive, `refund_out` negative). A `payout` has no allocations and names what it pays.
- A card or e-wallet tip is an allocation of kind `tip`, outside sales and VAT, added to the staff distribution total.
- Card and e-wallet payments keep their reference. A `reconciliation` row per batch holds expected, bank amount, difference (fees, chargebacks) and reason; open differences carry into the next day's report.

## 6. Credits: deposits, rain checks, vouchers
- `credit`: code, holder (player, bearer, or event organiser), source (deposit, rain check, voucher), linked round, expiry, and `credit_movement` rows (`issue`, `redeem`, `reverse_redeem`, `refund_out`, `expire`). Balance is their sum and cannot go below zero.
- A deposit or prepaid booking is a `deposit` payment that issues a credit. No tab is needed yet.
- Redeeming uses tender `credit`, in part or in full, under a row lock.
- A forfeit (no-show) posts a fee line on a new tab and redeems the credit against it, as one `redeem` movement with reason `forfeit`.
- Tax and receipt treatment of deposits: **accountant to confirm.**

## 7. Corrections
- Posted lines are never edited or deleted.
- Unpaid line on a tab with no allocation: void with a reason. Kitchen items already sent and started rounds need an approver.
- Paid or locked line: a credit tab with negative lines linked to the originals, plus a `refund` payment whose negative allocation targets the credit tab. The original tab stays `paid`. A credit cannot exceed what remains of the original line. It reverses discount and VAT in proportion. On a part-paid tab the credit is first netted against the unpaid balance, by a `correction` payment of amount 0, tender `credit`, in the current shift, with two allocations that sum to 0. Only an excess is paid out.
- A refund is split across the original tab's payments, newest first, each capped at what that payment allocated to the original tab minus refunds already linked to it (`refunds_allocation_id`), and returns on that payment's tender. Anything else needs an approver. A refunded `credit` tender restores the credit; a member charge gets a ledger reversal.
- A late charge on a paid tab (extension, rain stop) goes on a new tab linked to it, with the same `round_id`. Service charge lines are fixed when posted and split like any line.
- A pass refund or extension is a credit line and needs the refund permission.
- A member settlement is undone only by a ledger `adjustment`, and cannot be paid by member charge.
- Shirt exchange: return line plus new line, then collect or refund the difference.
- Wrong tender keyed: a `correction` pair (reverse and re-enter) on the same tab, in the current shift, with a reason, an approver and `corrects_payment_id`. If the original shift is closed, its report shows the adjustment as an annotation; its recorded count and variance do not change. A correction of a closed shift's payment counts in tender totals only, not in the current shift's expected cash.

## 8. Discounts, tax, receipts
- A discount is stored per line: type (senior, PWD, manual), ID number, holder name, approver.
- A line with senior or PWD relief stays on the holder's tab (or a non-player tab recording that holder) and cannot be moved. Anyone may pay it. Shared items are split first, then only the holder's share is discounted.
- Rates, VAT exemption and qualifying products are configuration. **An accountant must confirm them before launch.**
- Receipt numbers are sequential per terminal and never reused; reprints are marked as copies. **BIR registration and receipt format must be confirmed.**

## 9. Rounds
- `round` is created at booking or walk-in, before any sale: player, tee slot, holes planned, holes played, caddie, cart.
- Allowed moves: `booked` to `checked_in`, `cancelled` or `no_show`; `checked_in` to `started` or `cancelled`; `started` to `finished` or `partial`.
- `cancelled` and `no_show` release the slot in one transaction with the money: on a tab with no allocation the round lines are voided; on a part-paid or paid tab a credit tab is posted for them and netted as in section 7. Club policy then decides refund, keep as credit or forfeit, for paid amounts and deposits.
- `finished` and `partial` may still be unpaid; day end lists them.
- Green fee, cart, caddie, insurance and environmental fee lines carry `round_id`.
- The caddie SKU is flagged `payable` if the fee passes to the caddie. Day end totals it per caddie, and a `payout` settles it from the drawer. **The accountant confirms the treatment.**
- Extension 9 to 18: add a price-difference line and update holes planned.
- Rain stop: record holes played; the policy table gives a refund or a rain-check credit, computed once and stored as that credit tab or `credit` issue row, linked to the round. **The owner chooses the policy.** No-show charges are also the owner's choice.

## 10. Member accounts
- Only players with credit enabled and a limit. `member_ledger` holds charges, reversals, settlements and adjustments; balance is their sum.
- A member-charge payment names the account and the signer (a guest may sign) and writes its ledger row in the same transaction, with the account locked for the limit check. Over limit needs an approver.
- Refunds write a reversal. Mistakes are fixed with an adjustment entry. Monthly statement. Settlement is a payment in a shift that reduces the ledger, not a tab.

## 11. Shifts and day end
- Every payment belongs to an open shift. Expected cash = float + cash in - cash refunds - payouts + paid in, leaving out corrections of closed shifts.
- Blind count, variance recorded, closed shift immutable. Open tabs carry to the next shift.
- Business reports (sales, tax) use the date of `occurred_at`; cash and tender reconciliation use the entering shift. A late entry for a closed business date appears in a "prior period" block and does not alter the closed report.
- Day-end report: open tabs, finished rounds unpaid, sales by tax class, totals by tender, voids, refunds, discounts, credits outstanding, unaccounted paper slips.

## 12. Concurrency
- Every write carries a client-generated ID, so a retry does nothing twice.
- Tee slot capacity (4 per 10 minutes) is enforced inside the database transaction.
- Tabs carry a version number; a stale update is refused.

## 13. Internet outage
- Online only, with a 4G backup connection.
- If both fail: pre-numbered paper slips, each book issued to a named terminal or person, with the book number recorded on entry. Cash taken on slips is kept in a separate sealed envelope, not the drawer.
- On recovery, slips are entered in the current shift with a unique slip number, original `occurred_at` and a "late entry" flag, priced as of that time. The envelope is counted into that shift. Limit and slot checks warn and do not block.
- Day end accounts for every slip number: entered, void or lost with a reason.
- No offline queue, on purpose: sync conflicts cost more than this club needs.

## 14. Permissions and audit
- Void, refund, discount, price override, price edit, payout, tender correction and ledger adjustment each need a permission.
- An append-only audit log records who, when, before and after.

## 15. Stock (optional per SKU)
- `stock_movement`: receive, sale, return, adjust. On hand is the sum. Selling below zero warns and is allowed.

## 16. Migration
- A passport becomes a tab, a round and lines. Amounts are copied, never recomputed; unmatched charges map to legacy SKUs.
- Rehearse and match daily totals by tender and charge. Cut over at the start of a day, with shifts closed and passports settled. Keep the old data read-only.

## Left out
Multi-branch, purchasing and full inventory, loyalty points, a general promotion engine, a general ledger, a kitchen display.
