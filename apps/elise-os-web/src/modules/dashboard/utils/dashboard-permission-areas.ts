// -----
// A permission is `area.action`. The area is what a person calls that part.
// -----
const AREAS = new Map([
  ["customer", "Customers"],
  ["party", "Customers"],
  ["staff", "Staff"],
  ["store", "Store"],
  ["terminal", "Terminals"],
  ["catalogue", "Catalogue"],
  ["price", "Prices"],
  ["tender", "Payments"],
  ["shift", "Shifts"],
  ["report", "Reports"],
  ["order", "Sales"],
  ["payment", "Payments"],
  ["golf", "Golf"],
]);

export const permissionAreas = (permissions: readonly string[]) => {
  const areas = new Map<string, string[]>();
  for (const permission of permissions) {
    const prefix = permission.split(".")[0] ?? permission;
    const area = AREAS.get(prefix) ?? prefix.charAt(0).toUpperCase() + prefix.slice(1);
    areas.set(area, [...(areas.get(area) ?? []), permission]);
  }
  return [...areas];
};
