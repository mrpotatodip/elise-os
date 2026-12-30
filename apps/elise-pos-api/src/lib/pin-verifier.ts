// -----
// A staff PIN is kept only as this verifier. A terminal checks the PIN against
// it offline with WebCrypto, so it is PBKDF2, at the most iterations a Worker's
// WebCrypto takes.
// -----
const ITERATIONS = 100_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

export async function makePinVerifier(pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const hash = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    key,
    HASH_BITS,
  );
  return `pbkdf2-sha256$${ITERATIONS}$${base64(salt)}$${base64(new Uint8Array(hash))}`;
}
