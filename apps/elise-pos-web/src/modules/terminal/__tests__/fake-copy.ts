import { TerminalCopySchema, type SyncCommand, type TerminalCopy } from "@repo/contracts";

const id = (suffix: string) => `01900000-0000-7000-8000-0000000000${suffix}`;

export const IDS = {
  store: "01900000-0000-7000-8000-000000000002",
  category: id("10"),
  taxClass: id("11"),
  product: id("12"),
  ball: id("13"),
  channel: id("14"),
  standardList: id("15"),
  ballRow: id("16"),
  cash: id("17"),
};

// -----
// An order another terminal opened: 100.00 paid on one line, and a share of a
// ball split off it by amount, which holds no units.
// -----
export const partPaidShare = (): TerminalCopy["openOrders"][number] => {
  const line = {
    orderId: id("20"),
    status: "active" as const,
    voidReason: null,
    skuId: IDS.ball,
    modifiers: [],
    taxClassId: IDS.taxClass,
    standardPrice: 15000,
    unitPrice: 15000,
    priceRowId: IDS.ballRow,
    priceDataVersion: 7,
    note: null,
    serviceTime: null,
    postedBy: id("0a"),
    postedAt: "2026-12-30T01:00:00.000Z",
    terminalId: null,
    bundle: null,
  };
  return {
    id: id("20"),
    number: "FD2-00004",
    status: "open",
    version: 4,
    customerId: null,
    orderGroupId: null,
    channelId: IDS.channel,
    linkedOrderId: null,
    externalId: null,
    type: null,
    openedBy: id("0a"),
    openedAt: "2026-12-30T01:00:00.000Z",
    total: 15000,
    paid: 10000,
    lines: [
      { ...line, id: id("21"), splitFromLineId: null, quantity: 1, net: 10000 },
      { ...line, id: id("22"), splitFromLineId: id("21"), quantity: 0, net: 5000 },
    ],
  };
};

// -----
// A paid passport with locker key 12 out, and its unpaid linked order.
// -----
export const withPaidPassport = (copy: TerminalCopy): TerminalCopy => {
  const share = partPaidShare();
  const linked = { ...share, number: "FD2-00004-L1", paid: 0, linkedOrderId: id("40") };
  const paid = { ...share, id: id("40"), status: "paid" as const, paid: share.total, type: "golf.passport", lines: [] };
  const round = { holes: null, cartNumber: null, teeTime: null, caddieId: null, holesPlayed: null, rating: null };
  const passport = {
    orderId: paid.id,
    number: "270115-FD2-001",
    paperSerial: "A-0009",
    playerId: id("41"),
    round: { ...round, state: "checked_in" as const },
    lockerKey: { id: id("42"), number: "12", status: "out" as const },
  };
  const golf = {
    caddies: [],
    members: [],
    bags: [],
    passports: [{ ...passport, roundLines: [], bag: "none" as const }],
    closedOrders: [paid],
    lostKeySkuId: null,
    feeSkuIds: [],
    feeSkus: [],
  };
  return { ...copy, golf, openOrders: [...copy.openOrders, linked] };
};

// -----
// The ball needs a named person itself, or through a choice it requires or a
// part of the bundle it is.
// -----
export const withPersonRule = (copy: TerminalCopy, needs: "item" | "choice" | "bundle part"): TerminalCopy => {
  const { catalogue } = copy;
  const [ball] = catalogue.skus;
  const [product] = catalogue.products;
  if (ball === undefined || product === undefined) return copy;
  if (needs === "item") return { ...copy, catalogue: { ...catalogue, skus: [{ ...ball, customerRule: "person" }] } };
  const extra = {
    ...ball,
    id: id("31"),
    code: "ENGRAVE",
    variant: "",
    soldAlone: false,
    customerRule: "person",
  } as const;
  const skus = [ball, extra];
  if (needs === "bundle part") {
    const components = [{ skuId: extra.id, quantity: 1, pricing: "share" as const }];
    const bundles = [{ skuId: ball.id, allOrNothing: false, components }];
    const rows = copy.prices.rows.flatMap((row) => [row, { ...row, id: id("34"), skuId: extra.id }]);
    return { ...copy, catalogue: { ...catalogue, skus, bundles }, prices: { ...copy.prices, rows } };
  }
  const group = {
    id: id("32"),
    name: "Extras",
    required: false,
    minPicks: 0,
    maxPicks: 1,
    choices: [{ id: id("33"), skuId: extra.id }],
  };
  const products = [
    { ...product, modifierGroupIds: [group.id] },
    { ...product, id: id("35"), name: "Engraving" },
  ];
  const named = [ball, { ...extra, productId: id("35") }];
  const rows = copy.prices.rows.flatMap((row) => [row, { ...row, id: id("34"), skuId: extra.id }]);
  return {
    ...copy,
    catalogue: { ...catalogue, products, skus: named, modifierGroups: [group] },
    prices: { ...copy.prices, rows },
  };
};

type LockerKey = NonNullable<NonNullable<TerminalCopy["golf"]>["passports"][number]["lockerKey"]>;

const withLockerKey = (
  copy: TerminalCopy,
  orderId: string,
  change: (key: LockerKey | null) => LockerKey | null,
): TerminalCopy => {
  if (copy.golf === null) return copy;
  const passports = copy.golf.passports.map((passport) =>
    passport.orderId === orderId ? { ...passport, lockerKey: change(passport.lockerKey) } : passport,
  );
  return { ...copy, golf: { ...copy.golf, passports } };
};

const closedAs = (status: "returned" | "lost") => (key: LockerKey | null) => (key === null ? null : { ...key, status });

// -----
// The next terminal copy holds what the server accepted, as far as these tests
// read it back.
// -----
export const accepted = (copy: TerminalCopy, command: SyncCommand): TerminalCopy => {
  const { staffId, at } = command;
  switch (command.type) {
    case "customer.add": {
      const { partyId, name } = command.body;
      const customerGroupId = copy.customerGroups.find((group) => group.isDefault)?.id ?? null;
      const customer = { id: partyId, name, kind: "person" as const, customerGroupId };
      return { ...copy, customers: [...copy.customers, customer] };
    }
    case "golf.open_passport": {
      const { id: orderId, number, playerId, passportNumber, paperSerial, ...chosen } = command.body;
      const { holes, cartNumber, teeTime, caddieId, bagDropId } = chosen;
      const dropped = copy.golf?.bags ?? [];
      const order = {
        id: orderId,
        number,
        status: "open" as const,
        version: 1,
        customerId: playerId,
        orderGroupId: null,
        channelId: IDS.channel,
        linkedOrderId: null,
        externalId: dropped.find((bag) => bag.id === bagDropId)?.bagTag ?? null,
        type: "golf.passport",
        openedBy: staffId,
        openedAt: at,
        total: 0,
        paid: 0,
        lines: [],
      };
      const round = {
        state: "checked_in" as const,
        holes,
        cartNumber,
        teeTime,
        caddieId,
        holesPlayed: null,
        rating: null,
      };
      const passport = {
        orderId,
        number: passportNumber,
        paperSerial,
        playerId,
        round,
        lockerKey: null,
        roundLines: [],
        bag: bagDropId ? ("held" as const) : ("none" as const),
      };
      const golf = {
        caddies: copy.golf?.caddies ?? [],
        members: copy.golf?.members ?? [],
        bags: dropped.map((bag) => (bag.id === bagDropId ? { ...bag, passportOrderId: orderId } : bag)),
        passports: [...(copy.golf?.passports ?? []), passport],
        closedOrders: [],
        lostKeySkuId: copy.golf?.lostKeySkuId ?? null,
        feeSkuIds: copy.golf?.feeSkuIds ?? [],
        feeSkus: copy.golf?.feeSkus ?? [],
      };
      return { ...copy, golf, openOrders: [...copy.openOrders, order] };
    }
    case "golf.drop_bag": {
      if (copy.golf === null) return copy;
      const drop = { ...command.body, takenBy: staffId, takenAt: at, passportOrderId: null };
      return { ...copy, golf: { ...copy.golf, bags: [...copy.golf.bags, drop] } };
    }
    case "golf.release_bag": {
      if (copy.golf === null) return copy;
      const bags = copy.golf.bags.filter((bag) => bag.id !== command.bagDropId);
      return { ...copy, golf: { ...copy.golf, bags } };
    }
    case "golf.set_caddie": {
      const { orderId, body } = command;
      if (copy.golf === null) return copy;
      const passports = copy.golf.passports.map((passport) =>
        passport.orderId === orderId ? { ...passport, round: { ...passport.round, ...body } } : passport,
      );
      return { ...copy, golf: { ...copy.golf, passports } };
    }
    case "golf.set_round":
    case "golf.set_rating":
    case "golf.extend_round": {
      if (copy.golf === null) return copy;
      const marked = command.body;
      const passports = copy.golf.passports.map((passport) =>
        passport.orderId === command.orderId ? { ...passport, round: { ...passport.round, ...marked } } : passport,
      );
      return { ...copy, golf: { ...copy.golf, passports } };
    }
    case "golf.set_bag_tag": {
      const openOrders = copy.openOrders.map((order) =>
        order.id === command.orderId ? { ...order, externalId: command.body.bagTag } : order,
      );
      return { ...copy, openOrders };
    }
    case "golf.lend_locker_key": {
      const { id: loanId, keyNumber: number } = command.body;
      return withLockerKey(copy, command.orderId, () => ({ id: loanId, number, status: "out" }));
    }
    case "golf.return_locker_key":
      return withLockerKey(copy, command.orderId, closedAs("returned"));
    case "golf.lose_locker_key": {
      const { id: lineId, skuId, unitPrice, standardPrice, priceRowId, priceDataVersion } = command.body;
      const line = { id: lineId, skuId, unitPrice, standardPrice, priceRowId, priceDataVersion };
      const body = { ...line, quantity: 1, modifiers: [] };
      return accepted(withLockerKey(copy, command.orderId, closedAs("lost")), {
        ...command,
        type: "order.add_line",
        body,
      });
    }
    case "shift.open": {
      const { id: shiftId, openingFloat } = command.body;
      const openShift = { id: shiftId, status: "open" as const, openingFloat, openedBy: staffId, openedAt: at };
      return { ...copy, openShift };
    }
    case "shift.close": {
      if (copy.openShift === null) return copy;
      const { countedCash, reason } = command.body;
      // -----
      // No test here closes a shift that took money the fake would count.
      // -----
      const expectedCash = copy.openShift.openingFloat;
      const lastClosedShift = {
        ...copy.openShift,
        status: "closed" as const,
        closedBy: staffId,
        closedAt: at,
        countedCash,
        expectedCash,
        variance: countedCash - expectedCash,
        reason,
      };
      return { ...copy, openShift: null, lastClosedShift };
    }
    case "order.open": {
      const { channelId = IDS.channel, ...body } = command.body;
      const order = {
        ...body,
        channelId,
        status: "open" as const,
        version: 1,
        linkedOrderId: null,
        type: null,
        openedBy: staffId,
        openedAt: at,
        total: 0,
        paid: 0,
        lines: [],
      };
      return { ...copy, openOrders: [...copy.openOrders, order] };
    }
    case "order.add_line": {
      const { orderId, body } = command;
      const line = {
        id: body.id,
        orderId,
        status: "active" as const,
        voidReason: null,
        splitFromLineId: null,
        skuId: body.skuId,
        quantity: body.quantity,
        modifiers: [],
        taxClassId: IDS.taxClass,
        standardPrice: body.standardPrice,
        unitPrice: body.unitPrice,
        priceRowId: body.priceRowId,
        priceDataVersion: body.priceDataVersion,
        net: body.unitPrice * body.quantity,
        note: null,
        serviceTime: null,
        postedBy: staffId,
        postedAt: at,
        terminalId: null,
        bundle: null,
      };
      const openOrders = copy.openOrders.map((order) =>
        order.id === orderId
          ? { ...order, version: order.version + 1, total: order.total + line.net, lines: [...order.lines, line] }
          : order,
      );
      return { ...copy, openOrders };
    }
    case "order.void": {
      const openOrders = copy.openOrders.filter((order) => order.id !== command.orderId);
      const passport = copy.golf?.passports.find((each) => each.orderId === command.orderId);
      if (copy.golf === null || passport === undefined) return { ...copy, openOrders };
      const voided = copy.openOrders
        .filter((order) => order.id === command.orderId)
        .map((order) => ({ ...order, status: "void" as const, paid: 0 }));
      return { ...copy, openOrders, golf: { ...copy.golf, closedOrders: [...copy.golf.closedOrders, ...voided] } };
    }
    case "order.void_line": {
      const { orderId, lineId, body } = command;
      const openOrders = copy.openOrders.map((order) => {
        if (order.id !== orderId) return order;
        const lines = order.lines.map((line) =>
          line.id === lineId ? { ...line, status: "void" as const, voidReason: body.reason } : line,
        );
        const total = lines.reduce((sum, line) => (line.status === "void" ? sum : sum + line.net), 0);
        return { ...order, version: order.version + 1, total, lines };
      });
      return { ...copy, openOrders };
    }
    default:
      return copy;
  }
};

const PRICE_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun", "holiday"];

export const fakeCopy = (): TerminalCopy =>
  TerminalCopySchema.parse({
    store: { id: IDS.store, name: "Harbour Shop", timezone: "Asia/Manila", dayCutoffMinutes: 240, holidays: [] },
    catalogue: {
      categories: [{ id: IDS.category, name: "Goods" }],
      taxClasses: [{ id: IDS.taxClass, key: "vat", name: "VAT" }],
      channels: [{ id: IDS.channel, key: "counter", name: "Counter" }],
      products: [{ id: IDS.product, categoryId: IDS.category, name: "Ball", modifierGroupIds: [], archived: false }],
      skus: [
        {
          id: IDS.ball,
          productId: IDS.product,
          code: "BALL",
          variant: "",
          barcode: null,
          taxClassId: IDS.taxClass,
          discountable: true,
          soldAlone: true,
          openPrice: false,
          customerRule: "none",
          archived: false,
        },
      ],
      modifierGroups: [],
      bundles: [],
    },
    prices: {
      version: 7,
      lists: [
        {
          id: IDS.standardList,
          standard: true,
          priority: 0,
          validFrom: null,
          validTo: null,
          days: PRICE_DAYS,
          window: null,
          storeIds: null,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      rows: [
        {
          id: IDS.ballRow,
          priceListId: IDS.standardList,
          skuId: IDS.ball,
          price: 25050,
          effectiveFrom: "2026-01-01",
          customerGroupId: null,
          channelId: null,
        },
      ],
    },
    openOrders: [],
    tenderTypes: [
      {
        id: IDS.cash,
        key: "cash",
        name: "Cash",
        kind: "cash",
        opensDrawer: true,
        needsReference: false,
        givesChange: true,
        takesTips: false,
      },
    ],
    orderGroups: [],
    openShift: null,
    lastClosedShift: null,
    customerGroups: [],
    customers: [],
    staff: [],
  });
