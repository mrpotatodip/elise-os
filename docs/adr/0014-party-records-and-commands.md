# 0014: Party records, the default customer group and commands

**Status:** accepted, 2026-12-30. Built with parties and customers.

## Decision

- **Entities (platform core), completing ADR 0007:**
  - `party_organisations`, and the names and birth date on `party_persons`.
  - `party_contacts` (a phone or an email), `party_addresses` and `party_tax_ids` (TIN, senior, PWD).
  - `party_relationships` from one party to another, `contact_for` or `works_for`, with a start date and an optional end date.
  - `party_customers`, the customer role, with an optional customer group.
  - `tenant_commands`: a command ID a client made, with the answer it was first given.
- **Default customer group:** a tenant marks at most one of its customer groups as the default. A customer with no group resolves to it, and to none while the tenant has marked none.
- **Permission:** `customer.manage` covers making a customer group, choosing the default and setting a customer's group. Recording a party, and a quick add, need no permission.
- **Commands:** the quick add takes a command ID and the party ID from the caller. Its first request claims the command ID and applies it in one transaction. A later request with that ID answers what the first did and changes nothing. Later commands use the same table.
- **Invariants:**
  - A party's kind never changes, kept by a database trigger.
  - A party is archived, never deleted. Lookup leaves archived parties out, and a read by ID keeps them.
  - A relationship joins two different parties and never ends before it starts.
  - An answer to someone without `party.view_ids` holds no tax ID number.
  - A duplicate is warned about when a party is created, on the same phone (its last 10 digits), email (any case) or ID number of the same kind (letters and digits only). It never stops the party being made.
  - Every change to a party or a customer group writes the audit log, by a database trigger, in the same transaction.

## Why

- **The core needs them for every module:** bookings, golf and the POS all sell to the same parties.
- **A customer group decides prices,** so who sets it is a manager's choice, as for a price list (ADR 0009).
- **One command table** serves every command that must be safe to send twice, so no table of records carries a column for it.

## Costs

- The audit log holds tax ID numbers in its before and after rows. No route reads it yet; the one that does must ask for `party.view_ids`.
- A permission role made before this has no `customer.manage` until someone adds it.
- A duplicate warning tells the person who typed an ID number that another party has it, even without `party.view_ids`.

## Options not taken

- **The command ID as a column of the customer role.** It serves one command, and the offline queue has many (ADR 0005).
- **A default group made with each tenant.** A tenant with one price for everyone needs no group.
- **A unique index on phone, email or ID number.** A family shares a phone, and a wrong warning costs less than a refused sale.
