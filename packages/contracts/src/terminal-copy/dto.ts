import { z } from "zod";

import { BundlePricingSchema } from "../bundle/index.ts";
import { CategorySchema } from "../category/index.ts";
import { ChannelSchema } from "../channel/index.ts";
import { CustomerGroupSchema } from "../customer-group/index.ts";
import { ModifierGroupSchema } from "../modifier-group/index.ts";
import { OrderGroupSchema, OrderSchema } from "../order/index.ts";
import { PartyKindSchema } from "../party/index.ts";
import { PriceListSchema } from "../price-list/index.ts";
import { PriceRowSchema } from "../price-row/index.ts";
import { ProductSchema } from "../product/index.ts";
import { ClosedShiftSchema, OpenShiftSchema } from "../shift/index.ts";
import { SkuSchema } from "../sku/index.ts";
import { StoreSchema } from "../store/index.ts";
import { TaxClassSchema } from "../tax-class/index.ts";
import { TenderTypeSchema } from "../tender-type/index.ts";

const BundleSchema = z.object({
  skuId: z.uuid(),
  allOrNothing: z.boolean(),
  components: z.array(z.object({ skuId: z.uuid(), quantity: z.int(), pricing: BundlePricingSchema })),
});

const CatalogueSchema = z.object({
  categories: z.array(CategorySchema),
  taxClasses: z.array(TaxClassSchema),
  channels: z.array(ChannelSchema),
  products: z.array(ProductSchema.omit({ skus: true }).extend({ archived: z.boolean() })),
  skus: z.array(SkuSchema.omit({ unitCost: true })),
  modifierGroups: z.array(ModifierGroupSchema),
  bundles: z.array(BundleSchema),
});

// -----
// `createdAt` decides between two lists of the same priority.
// -----
const CopyPriceListSchema = PriceListSchema.omit({ name: true, active: true, archived: true }).extend({
  createdAt: z.iso.datetime(),
});

// -----
// No ID number, address or contact. The group is the one that prices the
// customer: their own, or else the tenant default.
// -----
const CopyCustomerSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  kind: PartyKindSchema,
  customerGroupId: z.uuid().nullable(),
});

const CopyStaffSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  permissions: z.array(z.string()),
  pinVerifier: z.string(),
});

const POS_COPY_FIELDS = {
  store: StoreSchema,
  catalogue: CatalogueSchema,
  prices: z.object({
    version: z.int(),
    lists: z.array(CopyPriceListSchema),
    rows: z.array(PriceRowSchema),
  }),
  // -----
  // `paid` is the order's charges so far, so a part-paid order shows what is due.
  // -----
  openOrders: z.array(OrderSchema.extend({ paid: z.int() })),
  tenderTypes: z.array(TenderTypeSchema),
  orderGroups: z.array(OrderGroupSchema),
  openShift: OpenShiftSchema.nullable(),
  // -----
  // The count is blind (ADR 0013), so the till learns the variance from here,
  // after the close.
  // -----
  lastClosedShift: ClosedShiftSchema.nullable(),
  customerGroups: z.array(CustomerGroupSchema),
  customers: z.array(CopyCustomerSchema),
  staff: z.array(CopyStaffSchema),
};

// -----
// A module's part is a top level key with the module's name (ADR 0036). It is
// null while the module is off, so its schema takes null and defaults to it.
// -----
export const terminalCopySchema = <Parts extends Record<string, z.ZodType>>(moduleParts: Parts) =>
  z.object({ ...POS_COPY_FIELDS, ...moduleParts });

export type PosTerminalCopy = z.infer<z.ZodObject<typeof POS_COPY_FIELDS>>;
