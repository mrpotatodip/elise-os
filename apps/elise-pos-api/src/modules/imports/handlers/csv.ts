export type CsvRecord = { readonly line: number; readonly cells: readonly string[] };

// -----
// One field, quoted or plain, and what ends it. A quoted field may hold commas,
// line breaks and doubled quotes.
// -----
const FIELD = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|\r|$)/uy;

// -----
// `null` is text that is not CSV, such as an unclosed quote. A record's line is
// the line of the file it starts on, and empty lines are dropped.
// -----
export function readCsv(text: string): CsvRecord[] | null {
  const source = text.replace(/^\uFEFF/u, "");
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let line = 1;
  let start = 1;
  let at = 0;
  while (at < source.length || cells.length > 0) {
    FIELD.lastIndex = at;
    const match = FIELD.exec(source);
    if (match === null) return null;
    const [field, quoted, plain = "", end = ""] = match;
    cells.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'));
    at += field.length;
    line += field.match(/\r\n|\n|\r/gu)?.length ?? 0;
    if (end === ",") continue;
    if (cells.some((cell) => cell.trim() !== "")) records.push({ line: start, cells });
    cells = [];
    start = line;
  }
  return records;
}
