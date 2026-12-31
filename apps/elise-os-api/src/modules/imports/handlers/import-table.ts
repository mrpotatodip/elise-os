import { Effect } from "effect";

import { Refused } from "#/lib/effect-runner";

import { readCsv } from "./csv";

export const IMPORT_ROW_LIMIT = 1000;

export type ImportLine<Column extends string> = {
  readonly line: number;
  readonly cell: (column: Column) => string;
};

const invalid = (message: string) => new Refused({ status: 422, code: "IMPORT_FILE_INVALID", message });

// -----
// The header names the columns, in any order. An unknown one refuses the file,
// so that a misspelt column is never read as blank.
// -----
export const readImportTable = <Column extends string>(
  csv: string,
  columns: readonly Column[],
  required: readonly Column[],
): Effect.Effect<ImportLine<Column>[], Refused> => {
  const records = readCsv(csv);
  if (records === null) return Effect.fail(invalid("The file is not CSV: check its quotes"));
  const [header, ...rows] = records;
  if (header === undefined) return Effect.fail(invalid("The file is empty"));
  const names = header.cells.map((name) => name.trim().toLowerCase());
  const known: ReadonlySet<string> = new Set(columns);
  const unknown = names.find((name) => !known.has(name));
  if (unknown !== undefined) return Effect.fail(invalid(`The file has an unknown column: ${unknown}`));
  if (new Set(names).size !== names.length) return Effect.fail(invalid("The file has a column twice"));
  const missing = required.find((column) => !names.includes(column));
  if (missing !== undefined) return Effect.fail(invalid(`The file has no ${missing} column`));
  if (rows.length === 0) return Effect.fail(invalid("The file has no rows"));
  if (rows.length > IMPORT_ROW_LIMIT) {
    return Effect.fail(invalid(`A file holds at most ${IMPORT_ROW_LIMIT} rows`));
  }
  const long = rows.find((row) => row.cells.length > names.length);
  if (long !== undefined) return Effect.fail(invalid(`Line ${long.line} has more values than the header`));
  return Effect.succeed(
    rows.map((row) => ({ line: row.line, cell: (column) => row.cells[names.indexOf(column)]?.trim() ?? "" })),
  );
};
