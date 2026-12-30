# 0002: Discount controls, fixed bundle components and promotion rules

**Status:** accepted, 2026-12-30, except promotion rules, which wait on the owner. Nothing is built yet.

## Decision

The POS design (`docs/design/pos-design.md`, section 2) adds:

- **Entities:** `discount_type` (maximum, stacking, priority, holder ID), `role_discount_limit`, and, if the owner wants them, `promo_rule` and `promo_rule_uses`.
- **Fields:** `discountable` and an optional unit cost on a SKU; `fixed` or `share` pricing on each bundle component and `all_or_nothing` on a bundle; the standard price snapshot, `applied_by`, `approved_by` and an adjustment source (`manual` or `promo_rule`) on order lines and adjustments.
- **Invariants:**
  - A non-discountable line is never reduced.
  - A line's net never goes below zero.
  - A discount above the role's limit, above the type's maximum, below cost, or of a custom amount needs a manager PIN.
  - One exclusive discount per line, by priority; stackable ones after, in priority order.
  - A bundle's fixed components keep their amount; only share components absorb the saving.

## Why

- **Discounts are the easiest way to take money from a till.** Limits per role, a PIN above them and a report per staff member and approver are the standard check.
- **Pass-through money is not the business's to discount.** A caddie fee is paid out to the caddie. A proportional split of a cheaper bundle would cut it, and the club would owe the caddie the difference out of its own pocket.
- **One fixed stacking rule.** Picking "best for the customer" means trying every combination, and staff cannot predict it. Priority is set once per type and gives the same answer every time.
- **Senior and PWD relief is set by law, not by us.** The design holds the rule as a tenant setting and blocks such sales without a PIN until the accountant fills it in.
- **A small rule type, not a promotion engine.** A condition and a reward covers buy-X-get-Y, spend thresholds and codes with limits. A general engine is a product of its own.

## Options not taken

- **Best-for-customer stacking.** Unpredictable at the counter and slow on large orders.
- **Editing the price to give a discount.** Hides the discount from reports and receipts.
- **One flat discount permission.** Gives every cashier unlimited discounts or none.
