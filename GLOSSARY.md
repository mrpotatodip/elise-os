# elise-os

A multi-tenant business platform that grows by modules. The POS is the first module; golf builds on it.

## Platform

**Platform core**:
The shared base every module builds on: tenants, stores, parties, the audit log, money and the module registry. It names no business concept.
_Avoid_: core (alone), POS core

**Module**:
One area of the business, built on the platform core and, where needed, on one or more other modules. It ships with the platform and is on or off for each tenant.
_Avoid_: plugin, submodule, add-on

**POS**:
The point-of-sale module: catalogue, prices, orders, payments, discounts, corrections, shifts and documents. It knows nothing about golf.
_Avoid_: POS core

**Party**:
A person or organisation one tenant deals with. A human at two businesses is two parties.
_Avoid_: contact, entity, user

**Person**:
A party that is one human.

**Organisation**:
A party that is a company, club or other body, such as a corporate member or a tournament organiser.
_Avoid_: company (alone), account

**Party role**:
What a party does for the tenant, such as customer or staff; one party can hold several.

**Party relationship**:
A dated link from one party to another, such as contact for, works for, or dependant of.

**Customer**:
The party role of buying from the tenant. Either kind of party can hold it.
_Avoid_: client, guest, player

**Staff**:
The party role of a person who works for the tenant, with a permission role and the stores it may use.
_Avoid_: user, employee, member (for staff)

**Permission role**:
A tenant's named set of permissions, which a staff role holds one of.
_Avoid_: role (alone), group

**Login**:
A sign-in to the platform, used for the dashboard. It is not a party; it links to at most one person in each tenant.
_Avoid_: user, account, person (for a login)

**Superuser**:
A login we have given the right to switch any tenant's modules from the dashboard. It is not a permission role of a tenant.
_Avoid_: admin, operator, platform admin

**Staff PIN**:
The PIN a staff member signs in with at a paired terminal.
_Avoid_: password, login (for a terminal sign-in)

**Dashboard**:
Where staff with a login set up the tenant and review its trading, apart from selling at a terminal.
_Avoid_: admin, back office, portal

**Terminal**:
A device paired to one store, where staff sign in with their staff PIN.
_Avoid_: device (alone), register

**Pairing code**:
The one-time code a manager types on a tablet to pair it as a terminal.

**Device credential**:
The secret a paired terminal keeps, which names it and so its tenant and store.

**Staff session**:
One staff member's signed-in time at one terminal.
_Avoid_: login

**Idle time**:
The 5 minutes with no touch or key press after which a signed-in terminal asks for the staff PIN again. A terminal past it is idle.
_Avoid_: lock, screen lock (a lock is what five wrong staff PIN tries make), timeout

**Terminal copy**:
What a paired terminal downloads of its store so it can sell with no connection.
_Avoid_: snapshot, cache

**Queue**:
The commands a terminal has taken that the server has not answered, and those it just has, kept in the order they were taken.
_Avoid_: outbox

**Invite**:
A one-time offer of dashboard access to a staff member, sent to an email or a phone; accepting it links a login to their person.
_Avoid_: invitation link, sign-up

**Ended staff**:
A staff role that has ended: its PINs are revoked and it can sign nothing after its end time.

**Quick add**:
Making a new customer from a name alone, at the counter.

**Command**:
One change a client asks for under an ID it made, applied once however often it is sent.

**Archived party**:
A party hidden from lookup. A party is archived, never deleted.

**Customer group**:
The one class a customer belongs to, such as member, staff or tourist, which prices can depend on. An active membership can decide it. A customer with none takes the tenant's default group.
_Avoid_: group (alone), player type

**Holiday calendar**:
The dates a store treats as holidays, which price lists can match like a day of the week.

## Orders

**Order**:
What a customer is charged for: a set of lines that is open until its allocations equal its total, then paid, or void if nothing was ever allocated.
_Avoid_: bill, tab, ticket, check

**Order type**:
A named preset for orders, supplied by a module, that sets the order's attributes and can block payment.

**Passport**:
The golf module's order type for one player's day at the club: exactly one player and at most one round.
_Avoid_: using it for any non-golf order

**External ID**:
A number issued outside the system that staff type on an order, such as a tag handed to a customer. Never generated, and held by at most one open order of a tenant, or by one a module still holds it for.
_Avoid_: reference, order number

**Bag tag**:
The external ID of a passport: the number the master caddie gives the player's bag. A tag from a bag drop is taken until the bag is released; a typed one, until the passport is closed and its round has ended.
_Avoid_: tag number, locker key

**Bag drop**:
The record the caddie house makes when a player's bag arrives, before any passport: its bag tag and club count, who took it and when (ADR 0046).
_Avoid_: bag check, check-in

**Club count**:
The number of clubs in a bag, counted at the bag drop and again at the bag release.

**Bag release**:
The caddie house handing a bag back once its player has paid: the clubs counted again, who did it and when (ADR 0047).
_Avoid_: check-out, bag claim

**Order group**:
A named set of orders, such as a table, a golf flight or an event, with an optional organiser, that can be paid together and listed on one statement.
_Avoid_: group (alone), event

**Linked order**:
A new order that takes a line meant for an order that was already paid or void, linked to that order.
_Avoid_: late tab

**Adjustment**:
A discount, service charge or rounding applied to a line or an order, kept apart from the price it changes.

**Bill discount**:
A discount applied to a whole order and spread over the lines that may take it.

**Credit order**:
An order of negative lines, linked to the lines of a paid or part-paid order, that corrects or refunds them.
_Avoid_: refund order, return

**Credit note**:
The document issued for a credit order.

## Catalogue

**Product**:
A thing the business sells, in one category, offered as one or more SKUs.
_Avoid_: item (for a product)

**SKU**:
One sellable variant of a product, with its own code, price and tax class, such as "Green fee, 18 holes".
_Avoid_: item, article

**Variant**:
What sets one SKU of a product apart from another, written as a plain label such as "18 holes" or "Large".
_Avoid_: option

**Category**:
One group of products in a tenant's flat list, used for reports, open-price SKUs and promo rules.
_Avoid_: department, charge type

**Add-on**:
A SKU that is not sold alone, only as a modifier choice on another line.

**Modifier choice**:
One pick in a modifier group on a line, such as a size or an add-on, which points to a SKU.
_Avoid_: modifier (for a single pick)

**Bundle**:
A SKU sold at one price that expands into component lines.
_Avoid_: package, combo

**Fixed component**:
A bundle component charged at its own SKU's price, so the bundle's saving never reduces it.

**Share component**:
A bundle component that takes a part of what is left of the bundle price, in proportion to its standard price.

**Open-price SKU**:
A SKU whose price staff type at the sale, for an item not yet listed.
_Avoid_: open amount, misc charge

**Tax class**:
The tax treatment a SKU belongs to, such as vatable, exempt or zero-rated.

**Archived SKU**:
A SKU hidden from the register and from price setup, kept because past lines point to it. A SKU is archived, never deleted.

## Prices

**Price list**:
A set of prices that applies at given dates, days and times, chosen by priority.
_Avoid_: price book

**Standard price list**:
The one price list that always applies and prices everything sellable; the reference for gross sales and savings.

**Price row**:
One price for one SKU in one price list, from a given time onwards, optionally only for a customer group or a channel. A price change is a new row, never an edit.

**Channel**:
How an order is sold, such as at the counter, dine-in or takeout, which prices can depend on.

**Price override**:
Not a thing in this domain: a listed price is never changed at the sale. A lower price is a discount.
_Avoid_: price override, price edit

**Promo price**:
A lower price from a price list, as opposed to a discount.
_Avoid_: promo (alone)

**Entitlement**:
A customer's right to use given items, in a date range, optionally a set number of times; a line it covers is charged nothing.
_Avoid_: pass (except as the name of a product that grants one)

## Payments

**Payment**:
Money received or paid out, on one tender, which is allocated to orders or a house account.
_Avoid_: checkout, transaction

**Tender type**:
A way money moves, set up by the tenant, such as cash, card or an e-wallet; each says whether it opens the drawer, needs a reference, gives change and takes tips.
_Avoid_: payment method

**Paid in**:
Cash put into the drawer that pays for no order, with a reason and a payee category.

**Payout**:
Cash taken from the drawer that pays for no order, with a reason and a payee category.

**Payee category**:
What kind of party cash came from or went to in a paid in or a payout, such as a supplier.

**Allocation**:
The part of a payment applied to one order or one house account payment; a tip is an allocation outside the order's total.

**Store credit**:
A balance a holder can spend as a tender: a deposit, voucher, gift card or rain check.
_Avoid_: credit (alone)

**House account**:
A customer's charge account, with a credit limit, paid off later.
_Avoid_: account (alone), member account

**Signer**:
A person allowed to charge a house account, optionally with a limit of their own.
_Avoid_: nominee (for a signer)

**Credit limit**:
The most a house account may owe.

**Manual entry**:
A correction to a house account's ledger made by hand, with a reason.
_Avoid_: adjustment (for the ledger)

**Tender batch**:
One batch of card or e-wallet payments, reconciled against what the bank paid.
_Avoid_: settlement, settlement batch

## Days and shifts

**Business date**:
The date a sale counts for: its time in the store's timezone, moved back by the store's day cut-off.

**Business day**:
One store's business date, open until it is closed; a closed business day never changes.

**Shift**:
One cashier's accountable period on one terminal, from opening float to counted close.

**Opening float**:
The cash in the drawer when a shift opens.

**Blind count**:
The cash a cashier counts at a shift's close, without seeing the expected cash.

**Expected cash**:
What a shift's drawer should hold: opening float, plus cash sales, minus cash refunds, plus paid in, minus payouts.

**Variance**:
The blind count minus the expected cash.

**Prior period**:
The part of a business day's report that shows entries belonging to an earlier, already closed business day.

## Offline

**Refused action**:
An action a terminal took offline that the server would not apply as sent; staff resolve each one.
_Avoid_: failed sync, conflict

**Flagged action**:
An action a terminal took offline that the server applied, but that staff must look at and resolve.
_Avoid_: warning, partial sync

**Offline PIN**:
An approver's second PIN, valid only for approvals on a terminal that is offline, and never for anything online.

## Documents

**Sales invoice**:
The document issued for an order when it is paid.
_Avoid_: receipt (until the accountant confirms the BIR terms)

## Golf

**Round**:
One player's play on the course: the holes, caddie and cart. A 27 or 36 hole day is one round.
_Avoid_: game, flight (for one player)

**SKU charge type**:
The golf charge a SKU is: one of the round fees (green, cart, user's, caddie, insurance, environmental) or the lost-key charge.
_Avoid_: fee category

**Round line**:
An order line that sells a round fee, joined to its round with the charge type it was sold as, on whichever order it is now.

**Paper serial**:
The number pre-printed on the club's paper passport, typed into the passport so the two can be matched.
_Avoid_: passport number (for the pre-printed number)

**Locker key loan**:
One locker key given to one passport, until it is returned or marked lost.

**Outlet**:
A named set of one store's terminals, such as a tee house or a lounge, by which sales are counted.

**Order slip number**:
The number on the paper slip a tee house or lounge fills in for an order, typed as the note of each line it covers.

**Caddie**:
The golf party role of a person who carries for players and is paid a fee per round. A caddie does not sign in.

**Membership**:
A club membership: a holder party, a member number and a status. A category such as individual, family or corporate, dates and the people it covers come later (ADR 0045).
_Avoid_: member account, customer group (for a membership)

**Member number**:
The number of a membership, typed by a manager. It is never used again, even after the membership ends.
_Avoid_: membership ID, card number
