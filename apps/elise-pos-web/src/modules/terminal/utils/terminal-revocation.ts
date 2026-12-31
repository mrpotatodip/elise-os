import type { DeviceStore } from "./terminal-device-store.ts";
import { codeOf } from "./terminal-problems.ts";

// -----
// The server refuses a device credential only once the terminal is revoked, so
// the device keeps that and stays revoked with no connection (ADR 0020).
// -----
export async function heedRevocation<Value>(store: DeviceStore, request: () => Promise<Value>): Promise<Value> {
  try {
    return await request();
  } catch (error) {
    if (error instanceof Error && codeOf(error) === "UNAUTHORIZED") await store.markRevoked();
    throw error;
  }
}
