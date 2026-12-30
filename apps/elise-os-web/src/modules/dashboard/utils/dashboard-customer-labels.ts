export const ID_KINDS = [
  { value: "senior", label: "Senior citizen ID" },
  { value: "pwd", label: "PWD ID" },
  { value: "tin", label: "Tax ID (TIN)" },
] as const;

export const idKindLabel = (kind: string) => ID_KINDS.find((each) => each.value === kind)?.label ?? kind;

export const readIdKind = (value: string) => ID_KINDS.find((each) => each.value === value)?.value ?? "senior";
