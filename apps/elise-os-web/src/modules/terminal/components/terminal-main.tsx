import type { StaffSession } from "@repo/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, useState } from "react";

import { terminalApi } from "../api/terminal-api.ts";
import { TerminalDeviceContext } from "../hooks/use-terminal-device.ts";
import { useSuspenseTerminalPairing } from "../hooks/use-terminal.ts";
import { deviceStore } from "../utils/terminal-device-store.ts";
import { TerminalHeader } from "./terminal-header.tsx";
import { TerminalPairing } from "./terminal-pairing.tsx";
import { TerminalSignIn } from "./terminal-sign-in.tsx";
import { TerminalSignedIn } from "./terminal-signed-in.tsx";

export type TerminalMainProps = {
  readonly send: typeof fetch;
  readonly databases: IDBFactory;
};

// -----
// `networkMode: "always"` so a request made with no connection fails and says
// so, instead of waiting paused behind a skeleton.
// -----
const newQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { networkMode: "always", retry: false }, mutations: { networkMode: "always" } },
  });

export function TerminalMain({ send, databases }: TerminalMainProps) {
  const [queryClient] = useState(newQueryClient);
  const [device] = useState(() => ({ api: terminalApi(send), store: deviceStore(databases) }));
  return (
    <QueryClientProvider client={queryClient}>
      <TerminalDeviceContext value={device}>
        <main className="mx-auto flex min-h-dvh w-full max-w-2xl touch-manipulation flex-col items-center justify-center p-[max(1.5rem,env(safe-area-inset-bottom))]">
          <Suspense fallback={<p role="status">Loading…</p>}>
            <TerminalView />
          </Suspense>
        </main>
      </TerminalDeviceContext>
    </QueryClientProvider>
  );
}

function TerminalView() {
  const pairing = useSuspenseTerminalPairing();
  const [session, setSession] = useState<StaffSession | null>(null);
  if (pairing === null) return <TerminalPairing />;
  return (
    <section className="w-full max-w-2xl space-y-6">
      <TerminalHeader pairing={pairing} />
      {session === null ? (
        <TerminalSignIn pairing={pairing} onSignedIn={setSession} />
      ) : (
        <TerminalSignedIn session={session} onSignOut={() => setSession(null)} />
      )}
    </section>
  );
}
