const TOKEN_BYTES = 32;
const PAIRING_CODE_LENGTH = 10;
const PAIRING_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

export const newSecretToken = () => base64Url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)));

// -----
// Takes the same time for any two texts of
// one length, so a guess learns nothing from
// how long the answer took.
// -----
export function isSameSecret(mine: string, theirs: string): boolean {
  let difference = mine.length ^ theirs.length;
  for (let index = 0; index < mine.length; index += 1) {
    difference |= mine.charCodeAt(index) ^ theirs.charCodeAt(index);
  }
  return difference === 0;
}

// -----
// A person types a pairing code on a tablet, so it is short and leaves out
// letters that read like digits. The alphabet has 32 letters, so a random byte
// picks each one evenly.
// -----
export const newPairingCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(PAIRING_CODE_LENGTH)), (byte) =>
    PAIRING_CODE_ALPHABET.charAt(byte % PAIRING_CODE_ALPHABET.length),
  ).join("");

export async function hashSecretToken(token: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
