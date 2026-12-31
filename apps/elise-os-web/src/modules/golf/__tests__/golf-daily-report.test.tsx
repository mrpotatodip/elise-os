import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ReportPassport } from "@repo/contracts";

import { DashboardStoreContext } from "#/modules/dashboard";

import { type Answer, me, renderDashboard } from "../../dashboard/__tests__/fake-dashboard.tsx";
import { GolfDailyReport } from "../components/golf-daily-report.tsx";

afterEach(cleanup);

const STORE = { id: "01900000-0000-7000-8000-000000000003", name: "Main", timezone: "Asia/Manila" };
const DATE = "2027-01-15";

const passport: ReportPassport = {
  orderId: "01900000-0000-7000-8000-000000000010",
  number: "270115-FD1-001",
  paperSerial: "A-77",
  playerName: "Pat Player",
  status: "paid",
  roundState: "started",
  checkedInBy: "Cora",
  checkedOutBy: "Dina",
};

const answers = new Map<string, Answer>([
  ["/api/me", me({ currency: "PHP", modules: ["pos", "golf"] })],
  [`/api/stores/${STORE.id}`, { ...STORE, dayCutoffMinutes: 240, holidays: [] }],
]);

const report = {
  date: DATE,
  passports: [passport],
  roundsNotEnded: [passport],
  caddieFees: [{ caddieId: null, number: null, name: null, total: 150_000 }],
  outletSales: [{ outletId: null, name: null, total: 200_000 }],
};

const send: typeof fetch = async (input) =>
  String(input) === `/api/golf/stores/${STORE.id}/daily-report?date=${DATE}`
    ? Response.json({ data: report, error: null })
    : Response.json({ data: null, error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });

const section = async (name: string) => within(await screen.findByRole("region", { name }));

describe("the golf daily report", () => {
  it("shows the passports, rounds not ended, caddie fees and sales by outlet of a date", async () => {
    renderDashboard(
      <DashboardStoreContext value={STORE}>
        <GolfDailyReport send={send} date={DATE} onDateChange={() => undefined} />
      </DashboardStoreContext>,
      answers,
    );
    const passports = await section("Passports");
    expect(passports.getByRole("row", { name: /270115-FD1-001 A-77 Pat Player Paid Cora Dina/u })).toBeTruthy();
    expect((await section("Rounds not ended")).getByRole("row", { name: /A-77 Pat Player Started/u })).toBeTruthy();
    expect(await (await section("Caddie fees")).findByRole("row", { name: /No caddie PHP 1,500\.00/u })).toBeTruthy();
    expect(
      await (await section("Sales by outlet")).findByRole("row", { name: /No outlet PHP 2,000\.00/u }),
    ).toBeTruthy();
  });
});
