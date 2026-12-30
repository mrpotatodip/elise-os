# 0016: Tender types, payments and allocations

**Status:** accepted, 2026-12-30. Built with payments.

## Decision

- **Entities (POS):** `pos_tender_types`, `pos_payments` and `pos_allocations`. A payment belongs to one store, terminal and shift. A tender type is the tenant's, and has a kind (`cash`, `card`, `e_wallet`, `bank`, `custom`) and four switches: opens the drawer, needs a reference, gives change, takes tips.
- **Payment kinds** are `sale`, `paid_in` and `payout`. `deposit`, `refund` and `correction` come with what needs them.
- **The client names the payment.** A resend from the same terminal answers with the payment as recorded and writes nothing.
- **A payment needs the terminal's open shift,** which stays locked while the payment is written, so a close cannot count the drawer in between. It records who entered it, who need not be who opened the shift.
- **Invariants:**
  - A sale's amount equals its allocations, and names an order once for each kind.
  - An order's `charge` allocations never pass its total. It is paid in the transaction where they equal it. A `tip` counts for nothing toward the total.
  - Only an open order takes an allocation. Each allocation names the order's version as the device read it, and a stale one is refused. A payment adds one to the version of each order it touches.
  - Change is what was tendered less the amount, on a tender that gives change. Any other tender takes exactly the amount.
  - A paid in and a payout are on a `cash` tender, carry a reason and a payee category, and have no allocations. A paid in is positive and a payout negative.
  - Payments and allocations are never updated or deleted by `elise_app`.
- **A shift's cash movements** are the payments of the shift on `cash` tenders, by kind.
- **An order with any allocation** is what `orderHasAllocation()` in `@repo/db` answers, for voiding and line changes.

## Why

- **The kind decides the drawer's cash,** not the drawer switch: a card slip may open the drawer and adds no cash to it.
- **The payee category is free text,** because the POS does not name the people a module pays.

## Costs

- A new tenant has no tender type until a manager adds one, so it cannot take payment.
- A tender type cannot yet be changed or archived.
- The database does not check that a sale's allocations add up to its amount: the rule in `@repo/pos` does.
- A permission role made before this has no `tender.manage` until someone adds it.

## Options not taken

- **An ID for each allocation.** Its payment, order and kind name it.
- **A paid total kept on the order.** It is summed from the allocations, so it cannot drift from them.
