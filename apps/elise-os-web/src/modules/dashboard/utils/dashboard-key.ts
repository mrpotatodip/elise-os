// -----
// The API wants a key for a group, channel, tax class or tender type: the name
// says it, unless one is typed.
// -----
export const dashboardKeyOf = (name: string, typed: string) =>
  typed.trim() ||
  name
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replaceAll(/[^a-z0-9]+/g, "_")
    .replaceAll(/^_+|_+$/g, "")
    .slice(0, 40) ||
  name.trim().slice(0, 40);
