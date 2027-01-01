# elise-os-api

The API for every module: Hono on Cloudflare Workers.

## Database users

The migrations make the roles `elise_app`, `elise_auth`, `elise_owner` and `elise_platform`, none of which can sign in. The API and the commands below connect as users that are members of one role each:

| Used by | Member of | Where its connection string goes |
|---|---|---|
| Tenant requests | `elise_app` | The `HYPERDRIVE` binding |
| Sign-in and sessions | `elise_auth` | The `HYPERDRIVE_AUTH` binding |
| A superuser's `/platform` routes (optional) | `elise_platform` | The `HYPERDRIVE_PLATFORM` binding |
| `create-tenant`, `switch-module`, `superuser`, `reset-password` | `elise_platform` | `PLATFORM_DATABASE_URL` |

Keep query caching off on every Hyperdrive config.

## The dashboard's Modules screen

A superuser switches any tenant's modules there, under the same rules as `switch-module` (ADR 0038). To set it up:

1. Apply the migrations.
2. Make a database user that is a member of `elise_platform`, and a Hyperdrive config for it with query caching off.
3. Add the `HYPERDRIVE_PLATFORM` binding to `wrangler.jsonc` with that config's id, and deploy. Without the binding the `/platform` routes answer `NOT_FOUND` and nobody sees the screen.
4. Grant the right.

```bash
pnpm --filter elise-os-api superuser grant --email ana@example.com
pnpm --filter elise-os-api superuser revoke --email ana@example.com
```

`PLATFORM_DATABASE_URL` comes from the environment. An email no login has is refused. A revoke applies on the next request. The login must be active staff of a tenant to get into the dashboard. Its password is the only check, so make it a strong one.

## Local development

Put `AUTH_SECRET`, `API_URL` and `WEB_URL` in `.dev.vars` (see `.env.schema`), point the two `localConnectionString` users in `wrangler.jsonc` at your database, then:

```bash
pnpm --filter elise-os-api dev
```

## Making a tenant

`PLATFORM_DATABASE_URL` and `MANAGER_PASSWORD` (12 characters or more) come from the environment, so neither shows in a process list.

```bash
pnpm --filter elise-os-api create-tenant \
  --name "Harbour Shop" --currency PHP --store Main --timezone Asia/Manila --day-cutoff 240 \
  --module pos --manager-name "Ana Reyes" --manager-email ana@example.com
```

Give `--module` once for each module, or not at all for a tenant with only the platform core. A set that lacks a needed module is refused, such as `golf` without `pos`, and nothing is written. Only the chosen modules are set up: without `pos` the tenant gets no price list or channel.

A manager email that already has a login gets the new tenant on that login, and its password stays.

With `pos`, the tenant starts with a `Cash` tender type that opens the drawer, gives change and takes tips. A tenant made before this has none. To add it:

1. Run `switch-module on --tenant <id> --module pos --role Manager` (see below). It gives the role every `pos` permission it lacks, including `tender.manage`.
2. Sign in to the dashboard with that role and add a cash tender type under **Tender types**.

## Switching a module on

`PLATFORM_DATABASE_URL` comes from the environment. `--tenant` is the ID that `create-tenant` printed.

```bash
pnpm --filter elise-os-api switch-module on \
  --tenant 0190f3a2-7c4e-7b1a-9c2d-000100000000 --module golf --role Manager
```

`--role` names the permission role that receives the module's permissions; the role keeps the ones it has. Without it, or with a role the tenant does not have, the command is refused and lists the tenant's roles. It is also refused while a needed module is off, such as `golf` without `pos`. A refusal writes nothing.

The module's setup runs in the same transaction and makes only what the tenant lacks, so a module that was off before finds its old data. Repeating the command changes nothing. The switch is in the tenant's audit log.

## Switching a module off

```bash
pnpm --filter elise-os-api switch-module off \
  --tenant 0190f3a2-7c4e-7b1a-9c2d-000100000000 --module golf
```

It is refused while a module that is on needs this one, such as `pos` while `golf` is on. It is also refused while the module has unfinished work, which the refusal lists: for `pos`, an open order or an open shift; for `golf`, an open passport, a round that has not ended or a locker key that is out. There is no way to force it. A refusal writes nothing.

The module's routes then answer `MODULE_OFF`. Its data is kept, and its permissions stay in the roles with no effect until it is on again. Repeating the command changes nothing. The switch is in the tenant's audit log.

Run it while the tenant is not trading: work started during the command is not seen by the check. An action still queued on an offline terminal becomes a refused action when the terminal syncs, and the rest of the queue applies. The dashboard's list of refused actions belongs to the POS, so with `pos` off it is hidden until `pos` is on again.

## Resetting a password

`PLATFORM_DATABASE_URL` and `NEW_PASSWORD` (12 characters or more) come from the environment.

```bash
pnpm --filter elise-os-api reset-password --email ana@example.com
```

It sets the password, ends every session of that login and clears its sign-in count.

## Routes

| Route | Needs | Answers |
|---|---|---|
| `GET /health` | Nothing | `{ ok: true }` |
| `POST /auth/sign-in/email` | Email and password | The session cookie; `TOO_MANY_TRIES` after five tries for an email in 15 minutes |
| `POST /auth/sign-out` | A session | Ends it |
| `GET /me` | A session | The login, its tenants and the picked one, with the staff role's permissions and the modules that are on |
| `PUT /me/tenant` | A session | Picks a tenant where the login is active staff |
| `GET /platform/tenants` | A superuser's session | Every tenant, with its modules that are on and its permission role names |
| `PUT /platform/tenants/:tenantId/modules/:module` | A superuser's session | Switches the module on (with `role`) or off; `SWITCH_REFUSED` with the command's words |
| `GET /stores`, `GET /stores/:storeId` | A picked tenant | The stores the staff role reaches |
| `PUT /stores/:storeId/holidays/:date` | `store.manage` | Adds or renames a holiday |
| `GET /pos/price-lists`, `GET /pos/channels` | A picked tenant, POS on | The tenant's price lists and channels |
| `POST /pos/price-lists`, `PATCH /pos/price-lists/:priceListId` | `price.manage` | Creates or edits a list; the standard one keeps its priority, stores and days |
| `POST /pos/price-lists/:priceListId/price-rows` | `price.manage` | Adds a price from a date |
| `POST /pos/channels` | `price.manage` | Adds a channel |
| `GET /pos/quote` | A picked tenant, POS on | What a SKU costs at a store, time, customer group and channel |
| `GET /parties?q=`, `GET /parties/:partyId` | A picked tenant | Looks up parties by name, or reads one; ID numbers only with `party.view_ids` |
| `POST /parties`, `PATCH /parties/:partyId` | A picked tenant | Records a person or an organisation, with a duplicate warning; renames or archives it |
| `POST /parties/:partyId/contacts`, `/addresses`, `/tax-ids` | A picked tenant | Adds a detail to a party |
| `POST /parties/:partyId/relationships`, `PATCH /parties/:partyId/relationships/:relationshipId` | A picked tenant | Ties two parties from a date; ends the tie |
| `PUT /parties/:partyId/customer` | `customer.manage` | Makes a party a customer, in a group or in none |
| `POST /customers` | A picked tenant | The quick add: a person and customer from a command ID, a party ID and a name |
| `GET /customer-groups` | A picked tenant | The tenant's customer groups |
| `POST /customer-groups`, `PATCH /customer-groups/:groupId` | `customer.manage` | Adds a group; makes one the default |
| `POST /staff` | `staff.manage` | A new staff role, with its staff PIN, for a new or a named person |
| `PUT /staff/:staffId/pin` | `staff.manage` | Sets or resets the staff PIN |
| `PATCH /staff/:staffId` | `staff.manage` | Ends the staff role |
| `POST /staff/:staffId/invites` | `staff.manage` | A dashboard invite token for an email or a phone |
| `POST /invites/acceptance` | The invite token, and a password or a session | Links a new or the signed-in login |
| `POST /terminals` | `terminal.manage` | A new terminal of a store, and its pairing code |
| `PATCH /terminals/:terminalId` | `terminal.manage` | Revokes the terminal, and the staff PINs it held |
| `POST /pairings` | A pairing code | The device credential, the terminal and its store |
| `GET /terminal/staff` | A device credential | The staff who may sign in there |
| `POST /terminal/session` | A device credential and a staff PIN | A staff session token |
| `GET /terminal/session` | A device credential and `x-staff-session` | Who is signed in |
| `POST /terminal/shifts` | A device credential and `x-staff-session`, POS on | Opens the terminal's shift with a float |
| `GET /terminal/shifts/current` | A device credential and `x-staff-session`, POS on | The open shift, without its expected cash |
| `PATCH /terminal/shifts/:shiftId` | A device credential and `x-staff-session`, POS on | Closes it with a blind count and a reason, and answers the variance |
| `POST /terminal/orders` | A device credential and `x-staff-session`, POS on | Opens an order under the client's ID and the terminal's number |
| `GET /terminal/orders/:orderId` | A device credential and `x-staff-session`, POS on | One order of the store, with its lines and total |
| `POST /terminal/orders/:orderId/lines` | A device credential and `x-staff-session`, POS on; `price.open` for a typed price | Adds a line, priced by the price lists, and keeps what it was sold at |
| `POST /terminal/order-groups` | A device credential and `x-staff-session`, POS on | Makes a named group, with an optional organiser |
| `GET /pos/tender-types` | A dashboard session, POS on | The tender types |
| `POST /pos/tender-types` | A dashboard session, POS on; `tender.manage` | Adds a tender type and what it does at the till |
| `GET /terminal/tender-types` | A device credential and `x-staff-session`, POS on | The tender types |
| `POST /terminal/payments` | A device credential and `x-staff-session`, POS on; an open shift | Records a sale with its allocations, a paid in or a payout, and answers its orders |
| `GET /terminal/customers?q=` | A device credential and `x-staff-session` | Looks up customers by name |
| `POST /terminal/customers` | A device credential and `x-staff-session` | The quick add, at the till |

A device credential is sent as `Authorization: Bearer <credential>`.

The sign-in limit is in ADR 0026, and the staff PIN lock in ADR 0023.
