import { pbkdf2Sync } from "node:crypto";

// -----
// A staff PIN verifier as the API makes one (ADR 0011), made with Node's PBKDF2
// so the terminal's own check is not what makes it. Few iterations keep the
// tests quick; a terminal reads the count from the verifier.
// -----
const SALT = Buffer.from("fake-salt-16byte");
const ITERATIONS = 1000;

export const verifierHash = (pin: string) => pbkdf2Sync(pin, SALT, ITERATIONS, 32, "sha256").toString("base64");

export const fakeVerifier = (pin: string) =>
  `pbkdf2-sha256$${ITERATIONS}$${SALT.toString("base64")}$${verifierHash(pin)}`;
