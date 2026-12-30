# 0024: The first POS extension points

**Status:** accepted, 2026-12-31. Not built.

## Decision

The golf passport (ADR 0025) is the first module on the POS. The POS adds only what it needs, with no golf name:

- **Order type:** an order may name the module's preset it was opened as.
- **Module commands in the queue:** a module adds its own sync actions, which run in the same transaction as the POS commands they call, and its own part of the terminal's copy.
- **Payment check:** a module may refuse payment of an order with a message. The server and the terminal both ask it.
- **External ID hold:** a module may keep an order's external ID taken after the order closes.
- **Posting terminal:** an order line records the terminal that added it.

## Why

- **A module changes the POS only through extension points** (`docs/standards/core-and-modules.md` 2.4).
- **One transaction** keeps a passport and its order from existing without each other, offline replay included.
- **Only what golf uses now.** The resource kind, line attribute schemas and report sections in the POS design wait for a module that needs them. The order slip number fits the line's note.

## Costs

- The list of sync actions is no longer closed within the POS contracts.
- A payment check runs in two places and must give the same answer.
- Lines made before this have no posting terminal.

## Options not taken

- **Golf columns on POS tables.** The POS would name a business concept.
- **All the extension points at once.** Most have no user yet.
