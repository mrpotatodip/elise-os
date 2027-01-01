import type { PairedTerminal, TerminalCopy, TerminalStaffListItem } from "@repo/contracts";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";

import { restoreStaff } from "../utils/terminal-restore.ts";
import { useTerminalDevice } from "./use-terminal-device.ts";
import { terminalKeys } from "./use-terminal.ts";

type SignedIn = { readonly staff: TerminalStaffListItem; readonly at: number; readonly activeAt: number };

// -----
// Who is signed in, also after the page is loaded again. A sync that ended after
// they signed in, and left the terminal copy without them, signs them out: their
// staff role ended, or they may no longer sign in at this store. With no
// connection no sync ends, so nobody is signed out.
// -----
export function useTerminalSignedIn({ terminal }: PairedTerminal, copy: TerminalCopy | null, syncedAt: number) {
  const { store } = useTerminalDevice();
  // -----
  // Read once for each time the terminal is shown, never from the cache.
  // -----
  const { data: restored } = useSuspenseQuery({
    queryKey: terminalKeys.session(terminal.id),
    queryFn: () => restoreStaff(store, Date.now()),
    staleTime: Infinity,
    gcTime: 0,
  });
  const [signedIn, setSignedIn] = useState<SignedIn | null>(() =>
    restored === null ? null : { ...restored, at: Date.now() },
  );
  const [removed, setRemoved] = useState<string | null>(null);

  if (signedIn !== null && copy !== null && syncedAt > signedIn.at) {
    if (!copy.staff.some((member) => member.id === signedIn.staff.id)) {
      setRemoved(signedIn.staff.name);
      setSignedIn(null);
    }
  }

  // -----
  // A staff PIN entered, at sign-in or on an idle terminal, starts the 12 hours
  // and the idle time afresh.
  // -----
  const enteredPin = (staff: TerminalStaffListItem) => {
    const now = Date.now();
    void store.saveSession({ staffId: staff.id, signedInAt: now, activeAt: now });
    return now;
  };

  return {
    signedIn,
    removed,
    signIn: (staff: TerminalStaffListItem) => {
      const now = enteredPin(staff);
      setRemoved(null);
      setSignedIn({ staff, at: now, activeAt: now });
    },
    enteredPin,
    signOut: () => {
      void store.clearSession();
      setSignedIn(null);
    },
  };
}
