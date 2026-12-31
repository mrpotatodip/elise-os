import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, useState } from "react";

import { Skeleton } from "#/components/ui/skeleton";
import type { WebModules } from "#/modules/shared";
import { WEB_MODULES } from "#/wiring";

import { terminalApi } from "../api/terminal-api.ts";
import { TerminalDeviceContext } from "../hooks/use-terminal-device.ts";
import { useSuspenseTerminalPairing } from "../hooks/use-terminal.ts";
import { deviceStore } from "../utils/terminal-device-store.ts";
import type { Locks } from "../utils/terminal-locks.ts";
import { TerminalPaired } from "./terminal-paired.tsx";
import { TerminalPairing } from "./terminal-pairing.tsx";
import { TerminalStranded } from "./terminal-stranded.tsx";

export type TerminalMainProps = {
  readonly send: typeof fetch;
  readonly databases: IDBFactory;
  readonly locks: Locks;
  readonly modules?: WebModules;
};

// -----
// `networkMode: "always"` so a request made with no connection fails and says
// so, instead of waiting paused behind a skeleton.
// -----
const newQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { networkMode: "always", retry: false }, mutations: { networkMode: "always" } },
  });

export function TerminalMain({ send, databases, locks, modules = WEB_MODULES }: TerminalMainProps) {
  const [queryClient] = useState(newQueryClient);
  const [device] = useState(() => ({
    api: terminalApi(send, modules),
    store: deviceStore(databases, modules),
    locks,
    modules,
  }));
  return (
    <QueryClientProvider client={queryClient}>
      <TerminalDeviceContext value={device}>
        <main className="flex min-h-dvh w-full touch-manipulation flex-col items-center justify-center">
          <Suspense
            fallback={
              <div role="status" className="w-full max-w-2xl space-y-4 p-6">
                <span className="sr-only">Loading…</span>
                <Skeleton className="h-10 w-1/2" />
                <Skeleton className="h-40" />
              </div>
            }
          >
            <TerminalView />
          </Suspense>
        </main>
      </TerminalDeviceContext>
    </QueryClientProvider>
  );
}

function TerminalView() {
  const pairing = useSuspenseTerminalPairing();
  if (pairing === null || pairing === "unreadable") {
    return (
      <div className="flex w-full max-w-2xl flex-col items-center p-6">
        {pairing === null ? <TerminalPairing /> : <TerminalStranded />}
      </div>
    );
  }
  return <TerminalPaired key={pairing.terminal.id} pairing={pairing} />;
}
