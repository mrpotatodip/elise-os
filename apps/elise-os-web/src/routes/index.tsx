import { createFileRoute } from "@tanstack/react-router";

import { TerminalMain, TerminalUnreadable } from "#/modules/terminal";

// -----
// Client only: who is paired is known to this device alone, and the page the
// server sends is then the same for every terminal, so the service worker may
// cache it.
// -----
export const Route = createFileRoute("/")({
  ssr: false,
  component: RouteComponent,
  errorComponent: TerminalUnreadable,
});

const send: typeof fetch = (input, init) => fetch(input, init);

const locks = {
  request: <Value,>(name: string, work: () => Promise<Value>) =>
    // SAFETY: a Web Locks request settles as the promise its callback returns, which the DOM types nest.
    navigator.locks.request(name, work) as Promise<Value>,
};

function RouteComponent() {
  return <TerminalMain send={send} databases={indexedDB} locks={locks} />;
}
