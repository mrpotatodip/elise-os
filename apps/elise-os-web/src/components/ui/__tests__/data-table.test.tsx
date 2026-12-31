import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { dataTableColumns } from "#/lib/data-table";

import { DataTable } from "../data-table.tsx";

type Row = { readonly id: string; readonly name: string; readonly quantity: number; readonly amount: number };

const column = dataTableColumns<Row>();
const COLUMNS = column.columns([
  column.display({ id: "name", header: "Name", footer: "Total", cell: ({ row }) => row.original.name }),
  column.display({ id: "quantity", header: "Quantity", cell: ({ row }) => row.original.quantity }),
  column.display({
    id: "amount",
    header: "Amount",
    footer: ({ table }) => table.options.data.reduce((total, row) => total + row.amount, 0),
    cell: ({ row }) => row.original.amount,
  }),
]);

const ROWS: readonly Row[] = [
  { id: "a", name: "Tee", quantity: 2, amount: 150 },
  { id: "b", name: "Ball", quantity: 1, amount: 75 },
];

const texts = (row: HTMLElement) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent);

afterEach(cleanup);

describe("the shared data table", () => {
  it("draws the header, a row for each item and the totals row", () => {
    render(<DataTable label="Sales" columns={COLUMNS} data={ROWS} rowId={(row) => row.id} />);
    const rows = screen.getAllByRole("row");
    expect(rows.map(texts)).toEqual([
      ["Name", "Quantity", "Amount"],
      ["Tee", "2", "150"],
      ["Ball", "1", "75"],
      ["Total", "225"],
    ]);
    expect(screen.getByRole("table", { name: "Sales" })).toBeTruthy();
    expect(rows[3]?.querySelector("td")?.colSpan).toBe(2);
  });
});
