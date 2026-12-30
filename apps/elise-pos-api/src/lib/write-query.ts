import { Effect } from "effect";
import { z } from "zod";

import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";

const DatabaseErrorSchema = z.object({ cause: z.object({ code: z.string(), constraint: z.string().optional() }) });

const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";
const FOREIGN_KEY_VIOLATION = "23503";

const REFUSALS: ReadonlyMap<string, { readonly code: string; readonly message: string }> = new Map([
  ["access_roles_tenantId_name_unique", { code: "ROLE_NAME_TAKEN", message: "A permission role has this name" }],
  ["pos_categories_tenantId_name_unique", { code: "CATEGORY_NAME_TAKEN", message: "A category has this name" }],
  ["pos_tax_classes_tenantId_key_unique", { code: "TAX_CLASS_KEY_TAKEN", message: "A tax class has this key" }],
  ["pos_skus_tenantId_code_unique", { code: "SKU_CODE_TAKEN", message: "A SKU has this code" }],
  ["pos_skus_active_barcode", { code: "BARCODE_TAKEN", message: "An active SKU has this barcode" }],
  [
    "pos_price_lists_standard",
    { code: "STANDARD_PRICE_LIST", message: "The standard price list is always on, at every store, on every day" },
  ],
  ["pos_price_lists_dates", { code: "PRICE_LIST_DATES", message: "A list cannot end before it starts" }],
  [
    "pos_price_rows_one_per_start",
    { code: "PRICE_ROW_EXISTS", message: "This list already has this price row from that date" },
  ],
  ["pos_channels_tenantId_key_unique", { code: "CHANNEL_KEY_TAKEN", message: "A channel has this key" }],
  ["pos_bundles_tenant_id_sku_id_pk", { code: "BUNDLE_EXISTS", message: "This SKU is already a bundle" }],
  ["pos_order_lines_tenant_id_id_pk", { code: "ORDER_LINE_ID_TAKEN", message: "An order line has this ID" }],
  [
    "party_customer_groups_tenantId_key_unique",
    { code: "CUSTOMER_GROUP_KEY_TAKEN", message: "A customer group has this key" },
  ],
  ["parties_tenant_id_id_pk", { code: "PARTY_ID_TAKEN", message: "A party has this ID" }],
  ["party_relationships_two", { code: "RELATIONSHIP_SELF", message: "A relationship joins two different parties" }],
  ["party_relationships_dates", { code: "RELATIONSHIP_DATES", message: "A relationship cannot end before it starts" }],
  ["pos_orders_number_per_terminal", { code: "ORDER_NUMBER_TAKEN", message: "This terminal used this number" }],
  ["pos_orders_open_external_id", { code: "EXTERNAL_ID_TAKEN", message: "Another order holds this external ID" }],
  ["pos_shifts_open_per_terminal", { code: "SHIFT_ALREADY_OPEN", message: "This terminal already has an open shift" }],
  ["pos_tender_types_tenantId_key_unique", { code: "TENDER_TYPE_KEY_TAKEN", message: "A tender type has this key" }],
  ["pos_payments_tenant_id_id_pk", { code: "PAYMENT_ID_TAKEN", message: "A payment has this ID" }],
  ["golf_passports_paper_serial", { code: "PAPER_SERIAL_TAKEN", message: "A passport has this paper serial" }],
  ["golf_outlets_name", { code: "OUTLET_NAME_TAKEN", message: "An outlet of this store has this name" }],
  ["golf_passports_number", { code: "PASSPORT_NUMBER_TAKEN", message: "A passport has this number" }],
  ["golf_caddies_active_number", { code: "CADDIE_NUMBER_TAKEN", message: "An active caddie has this number" }],
  ["golf_locker_keys_out", { code: "LOCKER_KEY_ALREADY_OUT", message: "This passport has a locker key out" }],
]);

// -----
// The database does the checks (Effect 2.4): a unique index answers a taken
// business key, a check answers a broken rule, and a foreign key, which includes
// the tenant, answers an ID that this tenant has no row for.
// -----
const refusalOf = (failure: DbError): Effect.Effect<never, DbError | NotFound | Refused> => {
  const found = DatabaseErrorSchema.safeParse(failure.cause);
  if (!found.success) return Effect.fail(failure);
  const { code, constraint } = found.data.cause;
  if (code === FOREIGN_KEY_VIOLATION) return Effect.fail(new NotFound());
  const broken = code === UNIQUE_VIOLATION || code === CHECK_VIOLATION;
  const refusal = broken ? REFUSALS.get(constraint ?? "") : undefined;
  return Effect.fail(refusal === undefined ? failure : new Refused({ status: 409, ...refusal }));
};

// -----
// Data and integrity errors (classes 22 and 23) fail the same way on every
// retry. A lost connection or a deadlock does not.
// -----
export const isBadData = (failure: DbError): boolean => {
  const found = DatabaseErrorSchema.safeParse(failure.cause);
  return found.success && /^2[23]/u.test(found.data.cause.code);
};

export type WriteError = DbError | NotFound | Refused;

export const writeQuery = <Result>(run: () => Promise<Result>): Effect.Effect<Result, WriteError> =>
  dbQuery(run).pipe(Effect.catchTag("DbError", refusalOf));
