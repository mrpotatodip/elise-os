import { parseId } from "@repo/core";

import type { Id } from "@repo/core";

import {
  accessRoles,
  golfBagDrops,
  golfCaddies,
  golfMemberships,
  golfLockerKeys,
  golfOutlets,
  golfOutletTerminals,
  golfPassports,
  golfRoundLines,
  golfRounds,
  golfSkuChargeTypes,
  parties,
  partyAddresses,
  partyContacts,
  partyCustomerGroups,
  partyCustomers,
  partyInvites,
  partyOrganisations,
  partyPersons,
  partyRelationships,
  partyStaff,
  partyTaxIds,
  platformLogins,
  posAllocations,
  posBundleComponents,
  posBundles,
  posCategories,
  posChannels,
  posModifierChoices,
  posModifierGroups,
  posOrderGroups,
  posOrderLineModifiers,
  posOrderLines,
  posOrders,
  posPayments,
  posPriceLists,
  posPriceRows,
  posProductModifierGroups,
  posProducts,
  posShifts,
  posSkus,
  posStoreCreditMovements,
  posStoreCredits,
  posSyncActions,
  posTaxClasses,
  posTenderTypes,
  tenantCommands,
  tenantModules,
  tenantStoreHolidays,
  tenants,
  tenantStores,
  tenantTerminals,
} from "../schema/index.ts";
import type { TestDb } from "./test-db.ts";

const ALL_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun", "holiday"];

export const idFor = <Entity extends string>(tenant: number, serial: number): Id<Entity> =>
  parseId<Entity>(`0190f3a2-7c4e-7b1a-9c2d-${String(tenant).padStart(4, "0")}${String(serial).padStart(8, "0")}`);

export type SeededTenant = ReturnType<typeof tenantIds>;

const tenantIds = (tenant: number) => ({
  tenantId: idFor<"Tenant">(tenant, 0),
  storeId: idFor<"Store">(tenant, 1),
  memberGroupId: idFor<"CustomerGroup">(tenant, 2),
  channelId: idFor<"Channel">(tenant, 3),
  categoryId: idFor<"Category">(tenant, 4),
  taxClassId: idFor<"TaxClass">(tenant, 5),
  productId: idFor<"Product">(tenant, 6),
  greenFee18: idFor<"Sku">(tenant, 7),
  greenFee9: idFor<"Sku">(tenant, 8),
  round27: idFor<"Sku">(tenant, 9),
  extraRice: idFor<"Sku">(tenant, 10),
  modifierGroupId: idFor<"ModifierGroup">(tenant, 11),
  standardListId: idFor<"PriceList">(tenant, 12),
  weekendListId: idFor<"PriceList">(tenant, 13),
  standardGreenFee18: idFor<"PriceRow">(tenant, 14),
  standardGreenFee9: idFor<"PriceRow">(tenant, 15),
  standardRound27: idFor<"PriceRow">(tenant, 16),
  standardExtraRice: idFor<"PriceRow">(tenant, 17),
  weekendGreenFee18: idFor<"PriceRow">(tenant, 18),
  loginId: idFor<"Login">(tenant, 20),
  staffId: idFor<"Staff">(tenant, 21),
  roleId: idFor<"Role">(tenant, 22),
  organisationId: idFor<"Party">(tenant, 24),
  closedShiftId: idFor<"Shift">(tenant, 25),
});

async function seedParties({ db }: TestDb, tenant: number, ids: SeededTenant) {
  const { tenantId, staffId: partyId, organisationId } = ids;
  await db.insert(parties).values({ tenantId, id: organisationId, kind: "organisation", displayName: "Company" });
  await db.insert(partyOrganisations).values({ tenantId, partyId: organisationId });
  await db
    .insert(partyContacts)
    .values({ tenantId, id: idFor(tenant, 25), partyId, kind: "phone", value: "1", matchKey: "1" });
  await db.insert(partyAddresses).values({ tenantId, id: idFor(tenant, 26), partyId, line1: "1 Road" });
  await db
    .insert(partyTaxIds)
    .values({ tenantId, id: idFor(tenant, 27), partyId, kind: "tin", number: "1", matchKey: "1" });
  await db.insert(partyRelationships).values({
    tenantId,
    id: idFor(tenant, 28),
    fromPartyId: partyId,
    toPartyId: organisationId,
    kind: "works_for",
    startsOn: "2027-01-01",
  });
  await db.insert(partyCustomers).values({ tenantId, partyId: organisationId, customerGroupId: ids.memberGroupId });
  await db.insert(tenantCommands).values({ tenantId, commandId: idFor(tenant, 29), answer: {} });
}

export async function seedTenant(test: TestDb, tenant: number): Promise<SeededTenant> {
  const ids = tenantIds(tenant);
  const { db } = test;
  const tenantId = ids.tenantId;
  await db.insert(tenants).values({ id: tenantId, name: `Club ${tenant}`, currency: "PHP" });
  await db.insert(tenantModules).values({ tenantId, module: "pos" });
  await db.insert(tenantStores).values({
    tenantId,
    id: ids.storeId,
    name: "Clubhouse",
    timezone: "Asia/Manila",
    dayCutoffMinutes: 240,
  });
  await db.insert(tenantStoreHolidays).values({ tenantId, storeId: ids.storeId, date: "2027-04-01", name: "Holiday" });
  await db.insert(tenantTerminals).values({
    tenantId,
    id: idFor<"Terminal">(tenant, 24),
    storeId: ids.storeId,
    code: "FD1",
    credentialHash: `credential-hash-${tenant}`,
  });
  await db.insert(partyCustomerGroups).values({ tenantId, id: ids.memberGroupId, key: "member", name: "Member" });
  await db.insert(platformLogins).values({ id: ids.loginId, name: "Manager", email: `manager-${tenant}@example.com` });
  await db.insert(parties).values({ tenantId, id: ids.staffId, kind: "person", displayName: "Manager" });
  await db.insert(partyPersons).values({ tenantId, partyId: ids.staffId, loginId: ids.loginId });
  await db.insert(accessRoles).values({ tenantId, id: ids.roleId, name: "Manager", permissions: ["staff.manage"] });
  await db.insert(partyStaff).values({ tenantId, partyId: ids.staffId, roleId: ids.roleId });
  await seedParties(test, tenant, ids);
  await db.insert(partyInvites).values({
    tenantId,
    id: idFor<"Invite">(tenant, 23),
    partyId: ids.staffId,
    email: `invite-${tenant}@example.com`,
    tokenHash: `token-hash-${tenant}`,
    expiresAt: new Date("2027-02-01T00:00:00Z"),
  });
  await db.insert(posShifts).values({
    tenantId,
    id: ids.closedShiftId,
    storeId: ids.storeId,
    terminalId: idFor<"Terminal">(tenant, 24),
    openedBy: ids.staffId,
    openingFloat: 100000,
    openedAt: new Date("2027-01-14T00:00:00Z"),
    closedBy: ids.staffId,
    closedAt: new Date("2027-01-14T09:00:00Z"),
    countedCash: 100000,
    expectedCash: 100000,
    variance: 0,
    closeReason: "End of day",
    closeCommandId: idFor<"Command">(tenant, 26),
  });
  await db.insert(posChannels).values({ tenantId, id: ids.channelId, key: "counter", name: "Counter" });
  await db.insert(posCategories).values({ tenantId, id: ids.categoryId, name: "Green fees" });
  await db.insert(posTaxClasses).values({ tenantId, id: ids.taxClassId, key: "vatable", name: "Vatable" });
  await db.insert(posProducts).values({ tenantId, id: ids.productId, categoryId: ids.categoryId, name: "Green fee" });
  await db.insert(posSkus).values([
    {
      tenantId,
      id: ids.greenFee18,
      productId: ids.productId,
      code: "GF-18",
      variant: "18 holes",
      taxClassId: ids.taxClassId,
    },
    {
      tenantId,
      id: ids.greenFee9,
      productId: ids.productId,
      code: "GF-9",
      variant: "9 holes",
      taxClassId: ids.taxClassId,
    },
    {
      tenantId,
      id: ids.round27,
      productId: ids.productId,
      code: "GF-27",
      variant: "27 holes",
      taxClassId: ids.taxClassId,
    },
    {
      tenantId,
      id: ids.extraRice,
      productId: ids.productId,
      code: "RICE",
      soldAlone: false,
      taxClassId: ids.taxClassId,
    },
  ]);
  await db
    .insert(posModifierGroups)
    .values({ tenantId, id: ids.modifierGroupId, name: "Add-ons", minPicks: 0, maxPicks: 2 });
  await db.insert(posModifierChoices).values({
    tenantId,
    id: idFor<"ModifierChoice">(tenant, 19),
    modifierGroupId: ids.modifierGroupId,
    skuId: ids.extraRice,
    position: 1,
  });
  await db
    .insert(posProductModifierGroups)
    .values({ tenantId, productId: ids.productId, modifierGroupId: ids.modifierGroupId, position: 1 });
  await db.insert(posBundles).values({ tenantId, skuId: ids.round27, allOrNothing: true });
  await db.insert(posBundleComponents).values([
    { tenantId, bundleSkuId: ids.round27, position: 1, skuId: ids.greenFee18, quantity: 1, pricing: "share" },
    { tenantId, bundleSkuId: ids.round27, position: 2, skuId: ids.greenFee9, quantity: 1, pricing: "share" },
  ]);
  await db.insert(posPriceLists).values([
    { tenantId, id: ids.standardListId, name: "Standard", standard: true, priority: 0, days: ALL_DAYS },
    { tenantId, id: ids.weekendListId, name: "Weekend", priority: 10, days: ["sat", "sun", "holiday"] },
  ]);
  const effectiveFrom = "2026-01-01";
  await db.insert(posPriceRows).values([
    {
      tenantId,
      id: ids.standardGreenFee18,
      priceListId: ids.standardListId,
      skuId: ids.greenFee18,
      price: 300000,
      effectiveFrom,
    },
    {
      tenantId,
      id: ids.standardGreenFee9,
      priceListId: ids.standardListId,
      skuId: ids.greenFee9,
      price: 180000,
      effectiveFrom,
    },
    {
      tenantId,
      id: ids.standardRound27,
      priceListId: ids.standardListId,
      skuId: ids.round27,
      price: 420000,
      effectiveFrom,
    },
    {
      tenantId,
      id: ids.standardExtraRice,
      priceListId: ids.standardListId,
      skuId: ids.extraRice,
      price: 5000,
      effectiveFrom,
    },
    {
      tenantId,
      id: ids.weekendGreenFee18,
      priceListId: ids.weekendListId,
      skuId: ids.greenFee18,
      price: 350000,
      effectiveFrom,
    },
  ]);
  await seedOrder(test, tenant, ids);
  await seedPayment(test, tenant, ids);
  await seedSync(test, tenant, ids);
  return ids;
}

async function seedSync({ db }: TestDb, tenant: number, ids: SeededTenant) {
  const { tenantId, storeId, staffId } = ids;
  const storeCreditId = idFor<"StoreCredit">(tenant, 35);
  const at = new Date("2027-01-14T02:00:00Z");
  await db
    .insert(posStoreCredits)
    .values({ tenantId, id: storeCreditId, code: "CREDIT", source: "overpayment", issuedAt: at });
  await db.insert(posStoreCreditMovements).values({
    tenantId,
    id: idFor<"StoreCreditMovement">(tenant, 36),
    storeCreditId,
    paymentId: idFor<"Payment">(tenant, 34),
    kind: "issue",
    amount: 100,
    occurredAt: at,
  });
  await db.insert(posSyncActions).values({
    tenantId,
    commandId: idFor<"Command">(tenant, 37),
    storeId,
    terminalId: idFor<"Terminal">(tenant, 24),
    staffId,
    type: "order.open",
    command: {},
    occurredAt: at,
    receivedAt: at,
    outcome: "refused",
    code: "NOT_FOUND",
    flags: [],
  });
}

async function seedPayment({ db }: TestDb, tenant: number, ids: SeededTenant) {
  const { tenantId, storeId, staffId } = ids;
  const tenderTypeId = idFor<"TenderType">(tenant, 33);
  const paymentId = idFor<"Payment">(tenant, 34);
  await db.insert(posTenderTypes).values({
    tenantId,
    id: tenderTypeId,
    key: "cash",
    name: "Cash",
    kind: "cash",
    opensDrawer: true,
    needsReference: false,
    givesChange: true,
    takesTips: true,
  });
  await db.insert(posPayments).values({
    tenantId,
    id: paymentId,
    storeId,
    terminalId: idFor<"Terminal">(tenant, 24),
    shiftId: ids.closedShiftId,
    kind: "sale",
    tenderTypeId,
    amount: 100000,
    tendered: 100000,
    change: 0,
    enteredBy: staffId,
    occurredAt: new Date("2027-01-14T02:00:00Z"),
  });
  await db
    .insert(posAllocations)
    .values({ tenantId, paymentId, orderId: idFor<"Order">(tenant, 31), kind: "charge", amount: 100000 });
}

async function seedOrder({ db }: TestDb, tenant: number, ids: SeededTenant) {
  const { tenantId, storeId, staffId } = ids;
  const orderGroupId = idFor<"OrderGroup">(tenant, 30);
  const orderId = idFor<"Order">(tenant, 31);
  const lineId = idFor<"OrderLine">(tenant, 32);
  await db.insert(posOrderGroups).values({ tenantId, id: orderGroupId, storeId, name: "Flight" });
  await db.insert(posOrders).values({
    tenantId,
    id: orderId,
    storeId,
    terminalId: idFor<"Terminal">(tenant, 24),
    number: "FD1-00001",
    orderGroupId,
    channelId: ids.channelId,
    openedBy: staffId,
    openedAt: new Date("2027-01-14T01:00:00Z"),
  });
  await db.insert(posOrderLines).values({
    tenantId,
    id: lineId,
    orderId,
    requestedOrderId: orderId,
    skuId: ids.greenFee18,
    quantity: 1,
    taxClassId: ids.taxClassId,
    standardPrice: 300000,
    unitPrice: 300000,
    priceRowId: ids.standardGreenFee18,
    priceDataVersion: 1,
    net: 305000,
    postedBy: staffId,
    postedAt: new Date("2027-01-14T01:00:00Z"),
  });
  await db.insert(posOrderLineModifiers).values({
    tenantId,
    lineId,
    position: 1,
    choiceId: idFor<"ModifierChoice">(tenant, 19),
    skuId: ids.extraRice,
    taxClassId: ids.taxClassId,
    standardPrice: 5000,
    unitPrice: 5000,
    priceRowId: ids.standardExtraRice,
  });
  await db.insert(golfPassports).values({ tenantId, orderId, number: "270114-FD1-001", paperSerial: "A-0001" });
  await db.insert(golfCaddies).values({ tenantId, partyId: staffId, number: "7" });
  await db
    .insert(golfMemberships)
    .values({ tenantId, id: idFor<"Command">(tenant, 61), partyId: staffId, number: "M-1" });
  await db.insert(golfRounds).values({ tenantId, orderId, caddieId: staffId });
  await db.insert(golfRoundLines).values({ tenantId, lineId, orderId, chargeType: "green" });
  const loanId = idFor<"Command">(tenant, 60);
  const issuedAt = new Date("2027-01-14T01:00:00Z");
  await db
    .insert(golfLockerKeys)
    .values({ tenantId, id: loanId, orderId, keyNumber: "12", issuedBy: staffId, issuedAt });
  await db.insert(golfSkuChargeTypes).values({ tenantId, skuId: ids.greenFee18, chargeType: "lost_key" });
  const outletId = idFor<"Command">(tenant, 33);
  await db.insert(golfOutlets).values({ tenantId, id: outletId, storeId, name: "Tee house" });
  await db.insert(golfOutletTerminals).values({ tenantId, terminalId: idFor<"Terminal">(tenant, 24), outletId });
  const drop = { id: idFor<"Command">(tenant, 34), storeId, bagTag: "7", clubs: 14, takenBy: staffId };
  await db.insert(golfBagDrops).values({ tenantId, ...drop, takenAt: issuedAt });
}
