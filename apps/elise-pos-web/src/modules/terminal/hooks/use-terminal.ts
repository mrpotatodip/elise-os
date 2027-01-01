import type { PairedTerminal } from "@repo/contracts";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";

import type { TerminalApi } from "../api/terminal-api.ts";
import type { DeviceStore } from "../utils/terminal-device-store.ts";
import { useTerminalDevice } from "./use-terminal-device.ts";

export const terminalKeys = {
  all: ["terminal"] as const,
  pairing: () => [...terminalKeys.all, "pairing"] as const,
  staff: (terminalId: string) => [...terminalKeys.all, "staff", terminalId] as const,
  till: () => [...terminalKeys.all, "till"] as const,
  session: (terminalId: string) => [...terminalKeys.all, "session", terminalId] as const,
  sync: (terminalId: string) => [...terminalKeys.all, "sync", terminalId] as const,
};

export const terminalQueries = {
  pairing: (store: DeviceStore) =>
    queryOptions({ queryKey: terminalKeys.pairing(), queryFn: store.readPairing, staleTime: Infinity }),
  till: (store: DeviceStore) => queryOptions({ queryKey: terminalKeys.till(), queryFn: store.readTill }),
  staff: (api: TerminalApi, { credential, terminal }: PairedTerminal) =>
    queryOptions({ queryKey: terminalKeys.staff(terminal.id), queryFn: () => api.listStaff(credential) }),
};

export function useSuspenseTerminalPairing() {
  const { store } = useTerminalDevice();
  return useSuspenseQuery(terminalQueries.pairing(store)).data;
}

export function useTerminalStaff(pairing: PairedTerminal) {
  const { api } = useTerminalDevice();
  return useQuery(terminalQueries.staff(api, pairing));
}
