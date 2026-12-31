import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { PairedTerminal } from "@repo/contracts";

import type { ModuleAction, QueueProblem } from "#/modules/shared";

import { queueAction, type TillAction } from "../utils/terminal-actions.ts";
import type { Till } from "../utils/terminal-device-store.ts";
import { signInStaff, unlockStaff, type SignInAttempt, type UnlockAttempt } from "../utils/terminal-sign-in.ts";
import { copyLock } from "../utils/terminal-sync.ts";
import { useTerminalDevice } from "./use-terminal-device.ts";
import { terminalKeys } from "./use-terminal.ts";

type SignIn = SignInAttempt & { readonly pairing: PairedTerminal };
type Unlock = UnlockAttempt & { readonly pairing: PairedTerminal };
type Queued = {
  readonly pairing: PairedTerminal;
  readonly staffId: string;
  readonly action: TillAction | ModuleAction;
};

// -----
// What a sell screen records an action with: the queue mutation, with the
// terminal and the signed-in staff member already given.
// -----
export type TerminalQueue = {
  readonly isPending: boolean;
  readonly problem: QueueProblem | null;
  readonly clearProblem: () => void;
  readonly mutate: (action: TillAction, options?: { readonly onSuccess: (till: Till) => void }) => void;
};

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
  const queue = useMutation({
    mutationFn: ({ pairing: { terminal }, staffId, action }: Queued) =>
      device.locks.request(copyLock(terminal.id), () =>
        store.updateTill(queueAction(device.modules)(action, { staffId, terminalCode: terminal.code }, Date.now())),
      ),
    onSuccess: async (_, { pairing }) => {
      await queryClient.invalidateQueries({ queryKey: terminalKeys.till() });
      void queryClient.invalidateQueries({ queryKey: terminalKeys.sync(pairing.terminal.id) });
    },
    onError: () => queryClient.invalidateQueries({ queryKey: terminalKeys.till() }),
  });
  return { pair, signIn, unlock, forget, markSeen, queue };
}
