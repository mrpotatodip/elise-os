# Dashboard

The dashboard is where staff with a login set up the tenant and review its trading (`GLOSSARY.md`). This spec covers its first release.

**Goal:** the club can set up and run the POS without a developer. A manager enters the catalogue, prices, staff and terminals, then checks each day's cash.

## 1. Scope

In the first release:

- Sign-in, invite acceptance and tenant pick
- Catalogue (with bundles and modifiers) and price lists
- CSV import of the catalogue and prices
- Staff, permission roles, PIN unlock and terminals
- Customers
- Store holidays and tender types
- Shifts, a daily summary, and refused and flagged actions
- Help: short task guides for cashiers and managers

Not in the first release: sales and discount reports, business days, tender batches, documents, store credit, house accounts, party relationships and email or SMS sending. Discounts, tax and documents wait on the accountant.

## 2. The app

- It lives in `apps/elise-os-web` under `/dashboard`, and `/` redirects there. The terminal is its own app, `apps/elise-pos-web` (ADR 0040).
- It is online only. The service worker caches no dashboard page or answer.
- It calls the API through the app's own `/api`, with the session cookie (ADR 0010). That proxy forwards only the dashboard's routes.
- It is made for a laptop. On a phone, the daily summary, shifts and refused actions must be readable.
- The tenant comes from the session (`PUT /me/tenant`). No page or request names it.
- A store picker shows the stores the staff role reaches. Catalogue, prices, customers, staff and roles are tenant-wide.
- A module that is off for the tenant has no screens.
- A superuser also has a Modules screen in a Platform group, which switches any tenant's modules (ADR 0038). Nobody else sees it.
- The menu groups the platform core's and the POS's screens by task: Selling, Trading, People and Store. Each module above the POS has its own group below them, such as Golf (ADR 0036). A group with no screen to open is hidden. Help is in the core's menu for every user.
- Money is shown in the tenant's currency and sent as integer minor units. Dates and times use the store's timezone.

The design and style are the ts-elise-lab dashboard's (`apps/elise-frontend-web`: `DESIGN.md`, `DESIGN-SCREENS.md`, `src/components/ui`, `src/modules/shell`). There are no separate mockups. Slice 1 ports the tokens, the shell and the components its screens need, and later slices reuse them.

- Only its Default theme is used, with no theme switcher.
- The terminal wears the same theme, with its own finger-sized components (ADR 0042).

The dashboard is a shadcn project on Base UI, style `base-vega` (ADR 0041). Its components are in `apps/elise-os-web/src/components/ui`, and tables use TanStack Table. The React standard (§7.6) says how to add a component. Button sizes are `default`, `sm`, `lg`, `icon` and `icon-sm`.

## 3. Permissions

The API enforces every permission. The dashboard only hides what the staff member cannot use.

| Area | Read | Write |
|---|---|---|
| Catalogue | Any dashboard staff | `catalogue.manage` |
| Price lists and channels | Any dashboard staff | `price.manage` |
| CSV import | | `catalogue.manage` and `price.manage` |
| Staff and permission roles | `staff.manage` | `staff.manage`, limited by ADR 0022 |
| Terminals | `terminal.manage` | `terminal.manage` |
| Customers | Any dashboard staff; ID numbers need `party.view_ids` | Any dashboard staff; customer groups and a customer's group need `customer.manage` |
| Holidays | Any dashboard staff | `store.manage` |
| Tender types | Any dashboard staff | `tender.manage` |
| Golf charges (golf module) | `catalogue.manage` | `catalogue.manage` |
| Caddies (golf module) | Screen: `caddie.manage` | `caddie.manage` |
| Members (golf module) | `membership.manage` | `membership.manage` |
| Shifts and daily summary | `report.view` (new) | |
| Refused and flagged actions | Any dashboard staff | Any dashboard staff (ADR 0019) |
| Modules of every tenant | A superuser | A superuser (ADR 0038) |

`report.view` is a new POS permission. `create-tenant` gives it to the Manager role. Existing Manager roles need it added by a migration, because nobody can grant a permission they do not hold (ADR 0022).

## 4. Screens

"Has" routes exist today. "Needs" routes are built with the screen. Paths under "Needs" are proposals.

### 4.1 Sign-in and layout

| Screen | Does | Has | Needs |
|---|---|---|---|
| Sign in | Email and password; sign out | `POST /auth/sign-in/email`, `POST /auth/sign-out` | A rate limit |
| Tenant pick | Shown when the login has more than one tenant | `GET /me`, `PUT /me/tenant` | |
| Accept invite | Sets a password, or links the signed-in login | `POST /invites/acceptance` | |
| Layout | Navigation by permission, store picker | `GET /me`, `GET /stores` | `GET /me` also answers the staff member's permissions |

A forgotten password is reset by a developer command beside `create-tenant`. The command is new.

### 4.2 Staff, roles and terminals

| Screen | Does | Has | Needs |
|---|---|---|---|
| Staff | List with role, stores, status and PIN lock. Add a person with a staff PIN. Change role or stores. Set a PIN, unlock, end | `POST /staff`, `PUT /staff/:staffId/pin`, `DELETE /staff/:staffId/pin-lock`, `PATCH /staff/:staffId` (end only) | `GET /staff`; `PATCH /staff/:staffId` for role and stores |
| Invite | Shows a link for the manager to copy and send. The token sits in the URL fragment, so it stays out of server logs | `POST /staff/:staffId/invites` | |
| Permission roles | List, add, rename, change permissions | `GET /permission-roles`, `POST /permission-roles` | `PATCH /permission-roles/:roleId` |
| Terminals | List by store. Add, and show the pairing code and its expiry once. Revoke | `POST /terminals`, `PATCH /terminals/:terminalId` | `GET /terminals` |

- Before a revoke, the screen says that it forces a new staff PIN for everyone who signed in there. After it, the screen lists those staff from the answer.
- Changing a role follows ADR 0027: a manager changes no role that holds a permission they lack, and adds none they lack.

### 4.3 Catalogue

| Screen | Does | Has | Needs |
|---|---|---|---|
| Products | Search, filter by category and archived. Flags a sellable SKU with no standard price | | `GET /pos/products` |
| Product | Edit name and category. Add SKUs. Edit variant, barcode, tax class and flags. Archive and unarchive | `POST /pos/products`, `GET /pos/products/:productId`, `POST /pos/products/:productId/skus` | `PATCH /pos/products/:productId`, `PATCH /pos/skus/:skuId` |
| Categories and tax classes | List and add | `POST /pos/categories`, `POST /pos/tax-classes` | `GET` of both |
| Modifiers | List, add, offer a group on a product | `POST /pos/modifier-groups`, `GET /pos/modifier-groups/:groupId`, `PUT /pos/products/:productId/modifier-groups/:groupId` | `GET /pos/modifier-groups` |
| Bundles | Set up components; show them | `POST /pos/skus/:skuId/bundle` | `GET /pos/skus/:skuId/bundle` |

A SKU code and a bundle's components never change (ADR 0009).

### 4.4 Price lists

| Screen | Does | Has | Needs |
|---|---|---|---|
| Price lists | List, add, edit, archive | `GET`, `POST /pos/price-lists`, `PATCH /pos/price-lists/:priceListId` | |
| Price list | Current, scheduled and past prices. Add a price from a date | `POST /pos/price-lists/:priceListId/price-rows` | `GET` of the same path |
| Channels | List and add | `GET`, `POST /pos/channels` | |
| Price check | What a SKU costs at a store, time, group and channel | `GET /pos/quote` | |

A price row is never edited. The screen offers only a new price from a date (ADR 0009).

### 4.5 CSV import

Two files:

- **Catalogue:** one row per SKU: SKU code, category, product, variant, barcode, tax class key, customer rule, flags and standard price.
- **Prices:** one row per price: price list, SKU code, price, and optional customer group and channel.

Rules:

- Rows match SKUs by code. A new code creates a SKU. A known code updates it.
- A missing category is created. A missing tax class, price list, customer group or channel refuses the row.
- A changed price adds a new price row from a date the manager picks. An unchanged price adds nothing.
- Prices are written in major units, such as `150.00`, and converted exactly to minor units.
- A preview shows what will be created, changed and refused. Applying writes all rows or none, in one transaction.
- Bundles and modifiers are not imported.
- A file holds at most 1,000 rows.
- A blank cell keeps what a known SKU has; a new SKU takes the default.
- A known SKU's row renames its product and moves it to the row's category. A new SKU joins the product of that name in that category.

- A price file names a price list by its name, and a customer group or channel by its key. A blank group or channel means all of them. An archived list, or a name two lists share, refuses the row.
- A price file is judged as a whole: two rows for one sale, or a group price and a channel price with no price for both together, refuse the rows.

Needs: `POST /pos/imports`, with a preview mode.

### 4.6 Customers

| Screen | Does | Has | Needs |
|---|---|---|---|
| Customers | Search by name, add with a duplicate warning | `GET /parties?q=`, `POST /parties` | A customers-only filter and paging on the list |
| Customer | Rename, archive, add contacts, addresses and ID numbers, set the group | `GET`, `PATCH /parties/:partyId`, `POST /parties/:partyId/contacts`, `/addresses`, `/tax-ids`, `PUT /parties/:partyId/customer` | |
| Customer groups | List, add, make default | `GET`, `POST /customer-groups`, `PATCH /customer-groups/:groupId` | |

### 4.7 Store settings

| Screen | Does | Has | Needs |
|---|---|---|---|
| Holidays | The store's holiday calendar; add, rename and remove | `GET /stores/:storeId`, `PUT /stores/:storeId/holidays/:date` | `DELETE` of the holiday path |
| Tender types | List and add | `GET`, `POST /pos/tender-types` | |

### 4.8 Trading

| Screen | Does | Has | Needs |
|---|---|---|---|
| Daily summary | One store, one business date (section 5) | | `GET /pos/stores/:storeId/daily-summary?date=` |
| Shifts | List by business date. A shift shows terminal, cashier, times, float, cash sales, paid in, payouts, count, expected cash, variance and reason | | `GET /pos/stores/:storeId/shifts?date=`, `GET /pos/shifts/:shiftId` |
| Refused and flagged actions | List per store; resolve each with a note | `GET /pos/stores/:storeId/sync-actions`, `PATCH /pos/sync-actions/:commandId` | |

Shifts are read-only. An open shift shows no expected cash, which keeps the count blind.

### 4.9 Help

| Screen | Does | Has | Needs |
|---|---|---|---|
| Help | The guides, in "For cashiers" and "For managers" | `GET /me` | |
| Guide | One guide at its own address: who can do it, numbered steps, "If something goes wrong" | `GET /me` | |

Any dashboard user reads every guide, with no permission. A POS guide is shown only when the POS module is on. The guides are typed data in the dashboard app, so a change to a screen changes its guide in the same pull request (#107).

## 5. Daily summary

The summary has two blocks for one store and business date. The business date follows the store's timezone and day cut-off.

- **Money:** payments that occurred on that date, by tender type, with sales, tips, paid in and payouts shown apart. This is checked against the drawer and the bank.
- **Sold:** lines added on that date, by category, with quantity and net, split into paid and still open. Voided lines and void orders are left out. A split share counts on its original line's date. Lines group by their product's current category.

The two blocks need not match: an order can be paid on a later date than its lines were added. A late-synced entry counts on the date it occurred.

## 6. Build order

Each slice ships its missing API routes with its screens.

1. Sign-in, invite, tenant pick, layout, password reset command and the sign-in rate limit
2. Staff, permission roles and terminals
3. Catalogue and price lists
4. CSV import
5. Customers, holidays and tender types
6. `report.view`, shifts, daily summary and refused actions

## 7. Open

Not decided. None blocks slice 1.

- Editing a SKU's customer rule and unit cost.
- Renaming or archiving a category, a modifier group, a tax class, a channel or a tender type.
- Stopping the offer of a modifier group on a product.
- Whether a change to a staff member or a role can leave no active staff with `staff.manage`.
