# 0044: A module may ask a question before an item is added

**Status:** accepted and built, 2027-01-01. It adds a terminal extension point to ADR 0036.

## Decision

- **Extension point:** before the register queues an item, it asks each module that is on for a question. It gives the order and the SKUs the item puts on it: the item's own, or a bundle's parts. The first answer in list order is shown.
- **The POS shows it** with two answers. "Cancel" queues nothing. "Add again" queues the action the cashier entered.
- **The view is not settled:** a module sees paid and void orders too, as they are before the register drops them.
- **Golf** asks when the item holds a charge type the round already has. The round's fee lines in the terminal copy leave out void lines and void orders.

## Why

- **A fee charged twice is a common mistake** once bundles hold fees, and the cashier can stop it before payment.
- **A question, not a refusal,** as a second fee is sometimes right, such as an extension from 9 to 18 holes.
- **The selling screen names no module** (ADR 0036, ADR 0039).

## Costs

- An extension is asked about too.
- Two terminals that cannot see each other's lines do not ask.
- The server does not check. An action queued another way adds the fee without a question.

## Options not taken

- **A refusal.** It would block the extension.
- **A dialog of the module's own.** It would put a module's screen parts on the selling screen.
