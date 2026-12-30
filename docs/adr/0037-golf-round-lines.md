# 0037: Golf round lines and extensions

**Status:** accepted, 2026-12-31.

## Decision

- **Line extension point:** the POS tells each module when order lines are added and when one is split.
- **Round line:** a line that sells a round fee is joined to its round when it is added, with the SKU's charge type at that moment. A part split off it is joined too. A line added to a passport's linked order joins the same round.
- **Charge types:** green, cart, user's, caddie, insurance and environmental are round fees. Several SKUs may hold each. The lost-key charge is not a round fee and is still held by one SKU.
- **Cancelling a round** voids its round lines on every order no money was taken for, including a line moved to another player's order.
- **A fee added to a cancelled round** is joined to it and voided at once on the same terms, so a queued or late sale is not billed and is in no caddie fee total.
- **Extension:** its fees are sold as ordinary lines. One golf action records the round's holes, which only go up, while the round is checked in or started.

## Why

- **Joined by the line, not the order,** so a fee moved to the order of the player who pays stays on the round that used it.
- **The charge type is saved with the line,** so marking a SKU again changes no past report (Core and modules 3.2).
- **The terminal does the same offline:** its copy names the fee SKUs, so a cancelled round's fees leave the bill before payment is taken.

## Costs

- A line sold before its SKU had a charge type is never a round line.
- A fee added to an ordinary order and then moved to a passport is not a round line.
- A round finished at 9 holes cannot be extended.
- The extension's lines and its holes are two actions, so one can be refused without the other.

## Options not taken

- **Reading round lines from the order a line was requested on.** It needs no table, but a SKU marked again would rewrite past rounds.
- **One action that sells an extension and sets the holes.** It would be a second way to add lines.
