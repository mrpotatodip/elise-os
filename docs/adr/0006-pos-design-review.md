# 0006: POS model decisions from the design review

**Status:** accepted, 2026-12-30. Nothing is built yet.

## Decision

A review of the POS design (`docs/design/pos-design.md`) settled these. Terms are in `GLOSSARY.md`.

- **Entities:**
  - `business_day` (POS): one store's business date, open or closed.
  - `order_group` (POS): a named set of orders with an optional organiser, replacing an order's bare `group_id` and v5's `event`.
  - A holiday calendar per store (platform core). The POS needs it for prices, and a bookings module will need it for its calendar.
  - `round_line` (golf): joins a round to its order lines with composite foreign keys.
  - An offline PIN per approver (platform core, on the staff role, ADR 0007), from ADR 0005.
- **Renames:**
  - `account` becomes `house_account`, and its ledger entries are charge, payment, reversal and manual entry.
  - `credit` becomes `store_credit`.
  - `settlement_batch` becomes `tender_batch`.
- **Prices:**
  - Exactly one standard price list per tenant. It always applies, has the lowest priority, and must price every sellable SKU.
  - Priority decides across lists: a list with no matching row is skipped, and within the chosen list the most specific row wins.
  - A price list may name its stores, and its day set may include `holiday`.
  - Every store of a tenant uses one currency.
  - Modifier choices are priced by price rows like SKUs.
- **Invariants:**
  - The payment invariant (amount = allocations + store-credit movements) holds for `sale`, `refund`, `deposit` and `correction` only. `paid_in` and `payout` have no allocations.
  - An allocation is a `charge` or a `tip`, and only charges count toward an order's paid total.
  - An order with any allocation is never voided.
  - On a part-paid order, a credit order is netted against the unpaid balance by a zero-sum `correction` payment, and only an excess is refunded.
  - A line covered by an entitlement has unit price 0 and keeps its standard price snapshot.
  - A bill discount is stored per line, sharing one group ID, and each line runs the normal stacking rule.
  - A closed business day never changes, and later entries show in a prior period block.
  - A sales invoice is issued per order when it is paid, numbered by the terminal itself, online or offline.

## Why

- **One word per thing.** "Core", "credit", "account", "settlement", "adjustment" and "group" each named two or more things in the design. Code would have inherited the clash.
- **Gaps the design left open would have been decided in code.** Payouts broke the payment invariant, there was no standard price to report gross against, and a part-paid order could only be fixed by paying cash out and back in.
- **v5 had already solved some of them.** The netting rule, the prior period block and the no-void rule for an order with allocations are v5's, and the POS design had dropped them.
- **The holiday calendar goes in the platform core** because a calendar of a store's days is not a business concept, and both the POS and bookings need it (`docs/standards/core-and-modules.md` 4.1).
- **Terminals number their own documents.** Reserved blocks were only needed if two issuers shared a series. A terminal that is the only issuer of its series never clashes, and blocks only leave gaps.

## Options not taken

- **Specificity before priority in price resolution.** A member row in a low-priority list would beat a high-priority promo, so the result would depend on which rows exist, not on the priority staff set.
- **An entitlement as a 100% discount.** It would count a pass already paid for as a discount, and inflate discount reports.
- **Reports by calendar date.** Sales after midnight would land on the wrong business day.
