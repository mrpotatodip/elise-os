import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { PairedTerminal } from "@repo/contracts";

import { signInStaff, unlockStaff, type SignInAttempt, type UnlockAttempt } from "../utils/terminal-sign-in.ts";
import { useTerminalDevice } from "./use-terminal-device.ts";
import { terminalKeys } from "./use-terminal.ts";

type SignIn = SignInAttempt & { readonly pairing: PairedTerminal };
type Unlock = UnlockAttempt & { readonly pairing: PairedTerminal };

export function useTerminalActions() {
  const device = useTerminalDevice();
  const { api, store } = device;
  const queryClient = useQueryClient();
  const pair = useMutation({
    mutationFn: async (code: string) => {
      const pairing = await api.pair(code);
      await store.savePairing(pairing);
      await navigator.storage?.persist?.();
      return pairing;
    },
    onSuccess: (pairing) => queryClient.setQueryData(terminalKeys.pairing(), pairing),
  });
  const signIn = useMutation({
    mutationFn: ({ pairing, staffId, pin }: SignIn) => signInStaff(device, pairing, { staffId, pin }),
    // -----
    // The PIN typed is not kept once the answer is in.
    // -----
    gcTime: 0,
    onError: () => queryClient.invalidateQueries({ queryKey: terminalKeys.all, refetchType: "active" }),
  });
  const unlock = useMutation({
    mutationFn: ({ pairing, ...attempt }: Unlock) => unlockStaff(device, pairing, attempt),
    gcTime: 0,
    onError: () => queryClient.invalidateQueries({ queryKey: terminalKeys.all, refetchType: "active" }),
  });
  const forget = useMutation({
    mutationFn: store.forgetPairing,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: terminalKeys.till() });
      queryClient.setQueryData(terminalKeys.pairing(), null);
    },
  });
  const markSeen = useMutation({
    mutationFn: (commandId: string) =>
      store.updateTill((till) => ({
        ...till,
        queue: till.queue.map((entry) => (entry.command.commandId === commandId ? { ...entry, seen: true } : entry)),
      })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: terminalKeys.till() }),
  });
  return { pair, signIn, unlock, forget, markSeen };
}
