import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useTerminalDevice } from "./use-terminal-device.ts";
import { terminalKeys } from "./use-terminal.ts";

type SignIn = { readonly credential: string; readonly staffId: string; readonly pin: string };

export function useTerminalActions() {
  const { api, store } = useTerminalDevice();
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
    mutationFn: ({ credential, staffId, pin }: SignIn) => api.signIn(credential, { staffId, pin }),
    onError: () => queryClient.invalidateQueries({ queryKey: terminalKeys.all, refetchType: "active" }),
  });
  const forget = useMutation({
    mutationFn: store.forgetPairing,
    onSuccess: () => queryClient.setQueryData(terminalKeys.pairing(), null),
  });
  return { pair, signIn, forget };
}
