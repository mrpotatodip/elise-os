import type { TerminalCopy } from "@repo/contracts";

// -----
// A verifier is `pbkdf2-sha256$<iterations>$<salt>$<hash>`, salt and hash in
// base64 (ADR 0011). The device never keeps it as the server sent it: the hash
// is replaced by its HMAC under a key that cannot be taken out of the browser,
// so a copy of the stored data alone tests no guess at a PIN.
// -----
const SCHEME = "pbkdf2-sha256";
const SEALED = "sealed:";
const HMAC = { name: "HMAC", hash: "SHA-256" } as const;
const HASH_BITS = 256;

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const bytesOf = (text: string) => Uint8Array.from(atob(text), (character) => character.charCodeAt(0));

const parse = (verifier: string) => {
  const [, iterations, salt = "", hash = ""] = verifier.split("$");
  return { iterations: Number(iterations), salt: bytesOf(salt), hash: bytesOf(hash) };
};

const derive = async (pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, HASH_BITS);
};

export const newPinKey = () => crypto.subtle.generateKey(HMAC, false, ["sign", "verify"]);

const seal = async (verifier: string, key: CryptoKey) => {
  const { iterations, salt, hash } = parse(verifier);
  const mac = new Uint8Array(await crypto.subtle.sign(HMAC.name, key, hash));
  return `${SEALED}${SCHEME}$${iterations}$${base64(salt)}$${base64(mac)}`;
};

export const sealVerifiers = async (copy: TerminalCopy, key: CryptoKey): Promise<TerminalCopy> => ({
  ...copy,
  staff: await Promise.all(
    copy.staff.map(async (member) => ({ ...member, pinVerifier: await seal(member.pinVerifier, key) })),
  ),
});

export async function isSealedPin(sealed: string, pin: string, key: CryptoKey): Promise<boolean> {
  if (!sealed.startsWith(SEALED)) return false;
  const { iterations, salt, hash: mac } = parse(sealed);
  return crypto.subtle.verify(HMAC.name, key, mac, await derive(pin, salt, iterations));
}
