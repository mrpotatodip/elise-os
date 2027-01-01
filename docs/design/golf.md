# Golf module, first release: the passport

The golf module (`@repo/golf`) builds on the POS (`docs/design/pos-design.md`, sections 4 and 5). This first release covers the front-desk passport, which the club runs on paper today. It replaces the POS design's section 5 where the two differ.

## Scope

In: open a passport, sell fees, food and shop items on it, record the cart, caddie, bag tag and locker key, take payment, and a daily report.

Out: booking, tee sheet, starter screen, membership, refunds and rain checks, caddie payout, discounts, BIR documents. The club cannot go live until discounts and documents exist.

The paper passport stays. Staff type its pre-printed serial into the system, and it is the fallback when a terminal cannot see a passport.

## Passport

- A passport is a POS order of the "passport" order type, plus a golf record. It has exactly one player, who is the order's customer, and at most one round.
- A visitor who does not play gets an ordinary order.
- **Passport number:** `yymmdd-<terminal code>-NNN`, the store's business date and a counter per terminal that starts at 001 each day. It needs no connection.
- **Paper serial:** required, unique in the tenant. An offline duplicate is refused at sync.
- **Opening** needs a player (a name is enough), the paper serial, and a dropped bag or "No bag". Cart number, locker key, caddie and tee time are optional.
- **Finding the player** is by name or member number, offline. The terminal copy holds each active membership as a party and a number only.
- **Bag tag:** the order's external ID, taken from the bag drop the passport is opened from, or typed later on the order. A dropped bag's tag stays taken until the bag is released; a typed one, while the order is open or the round has not ended. A refusal names the passport that holds it, so staff can end a forgotten round.
- **Bag drop:** the caddie house records a bag tag and a club count before any passport exists, on its own view of golf's screen, offline too (ADR 0046).
- **Bag release:** after play the caddie house finds the bag by tag, sees whether the player has paid, counts the clubs again and releases it. It is refused while anything is unpaid (ADR 0047).

## Round

- Made when the passport opens, as `checked_in`.
- `checked_in` to `started` or `cancelled`; `started` to `finished`, `partial` or `cancelled`. `partial` records the holes played.
- A caddie is required before `started`.
- Any staff with the round permission marks a state. An unmarked round blocks no payment and shows on the daily report.
- The rating is optional and recorded at check-out.

## Money

- The player pays at check-out. An early payment is allowed; later items go on a linked order.
- Check-out is the payment. "Check out by" is the staff who took it.
- Only an unreturned locker key blocks payment. Marking it lost sells the lost-key SKU, which is the SKU with the `lost_key` charge type.
- A queued payment for an order with a key out is money already taken: it is kept as store credit and flagged.
- The cart fee is per player. Two players sharing a cart carry the same cart number.
- **Extending 9 to 18** sells an extension SKU for each fee, priced as the difference, and updates the round's holes. Paid lines are not changed.
- Cancelling voids the round's lines on an unpaid order. A paid order stays as it is. A fee sold or synced after the cancel joins the round and is voided the same way.

## Food and outlets

- Tee house and lounge staff add to a passport from their own terminal, found by bag tag or passport number.
- The order slip number is the line's note. The signature stays on the paper.
- An outlet is a set of terminals. A line needs to record the terminal that posted it, which the POS does not do yet.

## Dashboard

Caddie list, member list (ADR 0045), outlet setup, SKU charge types, and a daily report: passports, rounds not ended, caddie fees by caddie and sales by outlet. These screens build on the dashboard's sign-in and layout (`docs/design/dashboard.md`).

The daily report is for one store and one business date, and takes `report.view`.

- **Passports** are those opened on the date. "Check out by" shows once the passport's order is paid and no order linked to it is open: the staff who took the last charge.
- **Rounds not ended** are those of the date's passports.
- **Caddie fees** are the active caddie lines posted on the date, by the round's caddie.
- **Sales by outlet** are the active lines posted on the date, paid or not, walk-in orders too. A terminal in no outlet counts under "No outlet".
- Lines of a void order count in neither.
