# 0016: Changing an order: void, split, move, linked orders

**Status:** accepted, 2026-12-30. Built with order changes.

## Decision

- **State changes are commands.** Voiding an order, and voiding, splitting or moving a line, each take a command ID and the order version the sender saw. A resend answers as the first one did. An old version is refused. Adding a line still checks no version (ADR 0015).
- **Lines stay.** A voided line is kept with status `void`, its reason, who voided it and when, and is left out of the total.
- **Split** takes a part off a line into a new line that points to it (`split_from_line_id`) and keeps every price snapshot, modifier choices included. By quantity, the net is split by the units on each share. By amount, the new share holds the amount and a quantity of 0, so the shares' quantities and nets both add up to what was sold.
- **Move** puts a line on another open order of the same store, which may be part-paid. The line's customer rules must hold for that order's customer. The answer holds both orders.
- **An order with any allocation** cannot be voided, and its lines cannot be voided, split or moved. The database function `pos_order_has_allocation(tenant, order)` answers this. It returns false until payments exist: the migration that adds allocations replaces it. Whatever allocates must lock the order row first, as these changes do.
- **A line for a paid or void order** goes on that order's open linked order, or on a new one with the same store, customer, order group and channel. Its number is the closed order's with `-L` and a count. `linked_order_id` names the closed order, and its presence is the flag staff see. A line records the order it was asked for (`requested_order_id`), so a resend still finds it.
- **The database refuses** any update to a line of a paid or void order.

## Why

- **A function, not a table.** Payments own the allocation rows, so this change adds no table that payments would have to replace.
- **Quantity 0 for a share taken by amount.** A quantity is a whole number (ADR 0015), and one item paid by two people is still one item sold.
- **The linked order's number comes from the closed one.** The server cannot draw from a device's counter, which the device may be using offline.

## Costs

- A receipt or report must show a line of quantity 0 as a share, not as none.
- A moved line keeps its price, even when the target order has another customer group or channel.
- Voiding and splitting need no permission of their own: who may void is still an open input of the POS design.
- Order types do not exist yet, so a linked order copies none.

## Options not taken

- **The same quantity on every share.** Reports would count the item once for each share.
- **A new pos_allocations table here.** Its shape belongs to payments.
