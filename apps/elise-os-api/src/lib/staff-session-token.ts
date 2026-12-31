import { z } from "zod";

import type { Id, Instant } from "@repo/core";

import { base64Url, isSameSecret } from "#/lib/secret-token";

const LIFETIME_MS = 12 * 60 * 60 * 1000;

const ClaimSchema = z.tuple([z.uuid(), z.coerce.number().int(), z.string()]);

// -----
// `AUTH_SECRET` also signs better-auth's cookie, so the signed text starts with
// a label that keeps the two apart.
// -----
async function signatureOf(
  secret: string,
  terminalId: Id<"Terminal">,
  claim: string,
  pinVerifier: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const algorithm = { name: "HMAC", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), algorithm, false, ["sign"]);
  const message = encoder.encode(`staff-session.${terminalId}.${claim}.${pinVerifier}`);
  return base64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, message)));
}

// -----
// A staff session is a signed statement, not a row. It names the terminal and
// the PIN verifier it was made with, so it works on that terminal only and dies
// when the PIN is changed, reset or revoked (ADR 0012).
// -----
export async function newStaffSession(
  secret: string,
  terminalId: Id<"Terminal">,
  staffId: string,
  at: Instant,
  pinVerifier: string,
) {
  const expiresAt = at + LIFETIME_MS;
  const claim = `${staffId}.${expiresAt}`;
  const signature = await signatureOf(secret, terminalId, claim, pinVerifier);
  return { token: `${claim}.${signature}`, expiresAt: new Date(expiresAt).toISOString() };
}

export function readStaffSession(token: string) {
  const claim = ClaimSchema.safeParse(token.split("."));
  if (!claim.success) return null;
  const [staffId, expiresAt] = claim.data;
  return { token, staffId, expiresAt };
}

export async function isStaffSessionOf(
  secret: string,
  session: NonNullable<ReturnType<typeof readStaffSession>>,
  terminalId: Id<"Terminal">,
  pinVerifier: string,
): Promise<boolean> {
  const claim = `${session.staffId}.${session.expiresAt}`;
  const signature = await signatureOf(secret, terminalId, claim, pinVerifier);
  return isSameSecret(session.token, `${claim}.${signature}`);
}
