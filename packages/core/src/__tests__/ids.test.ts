import { describe, expect, it } from "vitest";

import { idAt, parseId } from "../ids.ts";
import { parseInstant } from "../time.ts";

describe("idAt", () => {
  it("makes a UUIDv7 from the time and random bytes passed in", () => {
    const random = new Uint8Array([0xff, 0xff, 0xff, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07]);
    const id = idAt(parseInstant(0x019b_1234_5678), random);
    expect(id).toBe("019b1234-5678-7fff-bf01-020304050607");
    expect(parseId(id)).toBe(id);
  });
});
