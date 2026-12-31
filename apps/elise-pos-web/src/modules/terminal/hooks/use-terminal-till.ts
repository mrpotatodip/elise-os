import type { PairedTerminal } from "@repo/contracts";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";

import { syncTerminal } from "../utils/terminal-sync.ts";
import { useSendOnReconnect } from "./use-send-on-reconnect.ts";
import { useTerminalDevice } from "./use-terminal-device.ts";
import { terminalKeys, terminalQueries } from "./use-terminal.ts";

const SEND_EVERY = 5000;

// -----
// A suspense query keeps the last answer when a later read fails, but an
// unreadable queue has to stop the terminal, so the error is thrown.
// -----
export function useSuspenseTerminalTill() {
  const { store } = useTerminalDevice();
  const { data, error } = useSuspenseQuery(terminalQueries.till(store));
  if (error !== null) throw error;
  return data;
}

// -----
// Sends the queue while the terminal is paired, signed in or not: the queue
// belongs to the device credential. React Query runs it on an interval and when
// the connection returns.
// -----
export function useTerminalSync(pairing: PairedTerminal) {
  const { api, store, locks } = useTerminalDevice();
  const queryClient = useQueryClient();
  const queryKey = terminalKeys.sync(pairing.terminal.id);
  useSendOnReconnect(queryKey);
  return useQuery({
    queryKey,
    queryFn: async () => {
      try {
        await syncTerminal(api, store, locks, pairing);
        return null;
      } finally {
        await queryClient.invalidateQueries({ queryKey: terminalKeys.till() });
      }
    },
    refetchInterval: SEND_EVERY,
    refetchIntervalInBackground: true,
    refetchOnReconnect: false,
    refetchOnWindowFocus: "always",
  });
}
