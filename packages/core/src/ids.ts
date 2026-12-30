import type { Instant } from "./time.ts";

export type Id<Entity extends string> = string & { readonly entity: Entity };

const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

const HEX = 16;
const UUID_BYTES = 16;
const TIME_BYTES = 6;

export function idAt<Entity extends string>(at: Instant, random: Uint8Array): Id<Entity> {
  if (random.length < UUID_BYTES - TIME_BYTES) throw new RangeError("An ID takes 10 random bytes");
  const time = at.toString(HEX).padStart(TIME_BYTES * 2, "0");
  const tail = Array.from(random.subarray(0, UUID_BYTES - TIME_BYTES), (byte, index) => {
    if (index === 0) return (byte & 0x0f) | 0x70;
    if (index === 2) return (byte & 0x3f) | 0x80;
    return byte;
  })
    .map((byte) => byte.toString(HEX).padStart(2, "0"))
    .join("");
  const hex = `${time}${tail}`;
  return parseId<Entity>(
    `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`,
  );
}

export class InvalidIdError extends RangeError {}

export function parseId<Entity extends string>(text: string): Id<Entity> {
  if (!UUID_V7_PATTERN.test(text)) throw new InvalidIdError(`An ID is a lowercase UUIDv7: ${text}`);
  // SAFETY: checked above to be a UUIDv7; the caller names the entity it belongs to.
  return text as Id<Entity>;
}
