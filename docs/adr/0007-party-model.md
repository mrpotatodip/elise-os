# 0007: People and organisations are parties

**Status:** accepted, 2026-12-30. Nothing is built yet.

## Decision

Every person and organisation a tenant deals with is a **party**, owned by that tenant. What a party does for the tenant is a **party role**: customer, staff, and later the roles that modules add (a supplier for inventory, for example). A sign-in is a **login**. Logins are platform data and are not parties.

- **Entities (platform core):**
  - `party`: tenant-owned, with a kind, `person` or `organisation`, and a display name. Each kind has a subtype with the same key: `party_person` (names, birth date) and `party_organisation` (legal and trade name).
  - Contacts, addresses and tax ID numbers (including senior and PWD IDs) belong to the party, not to a role.
  - `party_relationship`: from one party to another, with a kind and dates. Examples: a person is the contact for an organisation, works for it, or is a dependant on another person's membership. The core and each module add their own kinds. Which rules use a relationship is the module's decision.
  - Each role is a table keyed by `(tenant_id, party_id)`. `customer` holds the customer group. `staff` holds the permission role, the stores, a staff PIN and the offline PIN (ADR 0006), and only a person may have it.
  - `login`: the platform sign-in (better-auth's user). A person party may link to one login, through an optional `login_id` on `party_person` that is unique per tenant. This is what platform.md used to call `person`, renamed so that "person" means only the party kind. A login grants nothing by itself: permissions come only from a role, and today only staff has any.
- **Sign-in:** a login is needed for the dashboard only. At a paired terminal, whose device credential names the tenant and store, staff sign in with their staff PIN. A staff member needs no email or phone number to work a till.
  - Offline, the terminal checks the staff PIN against a verifier kept under a non-extractable WebCrypto key, as for the offline PIN (ADR 0005), and only for staff allowed at its store. Five wrong tries lock that staff member on that terminal until it is online and a manager unlocks them. That lock slows guessing in the app only: it lives on the device.
  - **A lost terminal resets the staff PINs it held.** The key cannot be copied off the device, but whoever holds the device can still call it outside the app, skip the lock, and try every PIN of 4 to 6 digits in minutes. A staff PIN works at every paired terminal, so a PIN cracked that way would sign them in as that staff member anywhere in the store. Revoking a terminal therefore forces a new staff PIN for every staff member whose verifier it held, and revokes the offline PINs it held (ADR 0005). Until a staff member sets a new PIN, they cannot sign in at any terminal.
  - A manager gives a till-only staff member a staff PIN directly. Dashboard access is by invite to an email or phone number. Accepting it, with a new or an existing login, links that login to the person party. The invite token is an `elise_auth` use (`docs/design/multi-tenancy.md` 5).
  - A staff role is `active` or `ended`, with an end date. Ending it revokes the staff PIN and the offline PIN, drops their verifiers from terminals at the next sync, and refuses any action they sign after the end time. The party and its login link stay, and the login then reaches nothing.
- **References:**
  - A foreign key names the role when the role matters. An order's customer, a house account, a store credit holder and an order group's organiser all reference `customer`. Either kind of party can be a customer, so a company can hold a house account or organise an event.
  - A foreign key names `party` only when any party may be there, and names a subtype only on purpose, such as "must be a person".
  - A bearer stays a store credit with no customer.
- **Tenancy is unchanged:**
  - Every party table has `tenant_id`, composite foreign keys and both policies (ADR 0001).
  - The same human at two clubs is two parties, one in each tenant.
  - Only a login spans tenants, through one person party per tenant.
  - Party tables have no `store_id`: a customer is the same at every store of a tenant.

## Rules that follow

- **Not every name is a party.** An order may have no customer. A senior or PWD discount line keeps its own copy of the holder's name and ID number, the legal record, and may link to a party but need not. A party is made when the tenant will deal with that person again.
- **Documents copy, never point.** A discount line, sales invoice or statement copies the name, address and TIN it prints when it is issued. Editing a party later changes no issued document.
- **ID numbers need a permission.** Senior, PWD and tax ID numbers are sensitive personal information under the Data Privacy Act. Reading them on a party needs `party.view_ids`.
- **A party's kind is fixed, and a party is never deleted.** It can be archived, which hides it from lookup. Every change to a party is in `audit_log`.
- **A terminal keeps a slim copy of active customers:** name, customer group, member number and house account status. It keeps no ID numbers or addresses. A quick add made offline creates the party, its person row and the customer role under client IDs.
- **Duplicates are warned, not merged.** Creating a party warns when its phone, email or ID number matches another. Merge is designed later; it will point the merged party at the one kept and change no paid record.
- **Tables** are in the `party_` group: `parties`, `party_persons`, `party_organisations`, `party_relationships`, `party_customers`, `party_staff`. A module's role table is in that module's group, such as `golf_caddies`. `tenant_staff` is gone.
- **Module entities this ADR adds:**
  - Golf: a `caddie` role (caddie number, status, whether the caddie fee passes to them). A caddie does not sign in; a caddie who also runs a till holds the staff role too.
  - Golf: `membership` (holder party, number, category such as individual, family or corporate, status, dates). The people it covers are linked to the holder by a party relationship. The customer group stays the price class; it follows the membership category but is not the same thing. Dues and billing are not designed yet.
  - POS extension point, a **customer group resolver**: a module may decide a customer's group. Golf's rule: each membership category names a customer group and a priority, and a customer covered by an active membership gets the group of the highest-priority category among them. With none active, the group on the customer role applies, or the tenant's default. While a membership decides the group, staff cannot set it by hand. A terminal's copy holds the group as resolved.
  - POS: a SKU's customer rule is `none`, `any` or `person`. Golf's green fee, cart, caddie and insurance SKUs are `person`; a round's player is a person party. An organisation can still pay for the round, through an order group or a house account.
  - POS: `house_account_signer` (house account, person party, optional limit of their own, dates). A charge records the signer party, or a typed name for a guest, and an approver when over the limit. A "works for" relationship alone does not let a person charge an account. A person holder is a signer from the start; anyone else, dependants and nominees too, is added by hand. An organisation's account has no signer until one is added, so it cannot be charged before then.

## Why

- **Golf deals with organisations.** Corporate members, tournament organisers and sponsors pay, hold accounts and organise events. The POS design already listed "customer, bearer, or event organiser" as separate kinds of holder because there was no single type for them.
- **One person plays several roles.** A caddie master who plays on Mondays, or a member who organises a tournament, would otherwise be a staff row and a customer row with names, contacts and ID numbers copied between them, and their history split.
- **Later modules add roles, not copies.** Inventory needs suppliers, bookings needs guests, and accounts receivable sends statements to organisations. Each one becomes a role table on an existing party.
- **It costs nothing now.** No table exists yet. After the first migration, every customer foreign key would have to move.
- **The stack already assumes it.** ts-elise-lab runs this model, and the standards ported from it (`docs/standards/database.md` 1) name `parties`, `party_persons` and `party_organizations`.

## Costs

- Reading a customer joins the party, its subtype and the role. Views or one repository function hide the join, and every query still starts from `tenant_id`.
- A quick add at the counter creates a party, its subtype and a customer role in one command, with IDs the device makes (ADR 0005).
- Two parties for the same human can still happen. A merge (one party pointing at the one it was merged into, with paid records left untouched) is not designed yet.
- A person's data sits in one place, so one role's screen can show data that another role entered. Which fields each permission may read is part of the role design.

## Options not taken

- **Separate customer and staff tables** (the earlier core design). Simple at first, but organisations have no home, and a person with two roles is two records.
- **Parties shared across tenants.** One golfer record for many clubs would let one business see another's data, and it breaks "no shared business data across tenants" (ADR 0001).
- **A login as a party.** A login is platform data that exists before any tenant is known (`elise_auth`). A party is tenant data under RLS.
- **The login link on the staff role.** A later member portal would need a second link from a login to a customer. On the person party, one link serves every role.
- **A login per cashier for terminal sign-in.** Every cashier would need an email or phone, and a change of cashier would be a full sign-out and sign-in on a shared tablet.
- **A caddie as staff.** Caddies are paid a fee per round and neither sign in nor run a till; staff would give them permissions they never use.
- **Membership as a customer group.** A group is a price class; a membership has a number, a holder, covered people, a status and dates.
- **Charging rights from relationships.** Who may charge an account is a choice about that account, with its own limits, not a fact about who works where.
- **A customer with an "is a company" flag.** It covers organisations as customers, but not staff, suppliers or relationships.
