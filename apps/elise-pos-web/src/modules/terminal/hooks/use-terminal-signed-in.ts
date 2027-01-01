import type { TerminalStaffListItem, TerminalCopy } from "@repo/contracts";
import { useState } from "react";

type SignedIn = { readonly staff: TerminalStaffListItem; readonly at: number };

// -----
// Who is signed in. A sync that ended after they signed in, and left the
// terminal copy without them, signs them out: their staff role ended, or they
// may no longer sign in at this store. With no connection no sync ends, so
// nobody is signed out.
// -----
export function useTerminalSignedIn(copy: TerminalCopy | null, syncedAt: number) {
  const [signedIn, setSignedIn] = useState<SignedIn | null>(null);
  const [removed, setRemoved] = useState<string | null>(null);

  if (signedIn !== null && copy !== null && syncedAt > signedIn.at) {
    if (!copy.staff.some((member) => member.id === signedIn.staff.id)) {
      setRemoved(signedIn.staff.name);
      setSignedIn(null);
    }
  }

  return {
    staff: signedIn?.staff ?? null,
    removed,
    signIn: (staff: TerminalStaffListItem) => {
      setRemoved(null);
      setSignedIn({ staff, at: Date.now() });
    },
    signOut: () => setSignedIn(null),
  };
}
