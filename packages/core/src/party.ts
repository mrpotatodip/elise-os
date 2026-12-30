const PHONE_KEY_DIGITS = 10;

// -----
// What two writings of one contact or ID number share, for the duplicate
// warning. A phone keeps its last 10 digits, so the local and the
// international form of a mobile number match.
// -----
export function taxIdMatchKey(number: string): string {
  return number.replaceAll(/[^\da-z]/giu, "").toUpperCase();
}

export function contactMatchKey(kind: "phone" | "email", value: string): string {
  if (kind === "email") return value.trim().toLowerCase();
  return value.replaceAll(/\D/gu, "").slice(-PHONE_KEY_DIGITS);
}
