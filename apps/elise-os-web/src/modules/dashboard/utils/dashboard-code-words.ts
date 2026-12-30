// -----
// `order.add_line` reads "Order add line", `SHIFT_MISSING` reads "Shift
// missing": a code added later still reads as words.
// -----
export const codeWords = (code: string) => {
  const text = code.replaceAll(/[._]/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
