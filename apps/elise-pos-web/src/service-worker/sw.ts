import { answerFromShell, SHELL_PAGE } from "./shell-cache.ts";

type Waiting = Event & { readonly waitUntil: (work: Promise<void>) => void };
type Fetching = Event & { readonly request: Request; readonly respondWith: (answer: Promise<Response>) => void };

declare const SHELL_BUILD: { readonly version: string; readonly files: readonly string[] };

const PREFIX = "elise-shell-";
const { version, files } = SHELL_BUILD;
const CACHE = `${PREFIX}${version}`;

const install = async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll([SHELL_PAGE, ...files]);
};

const dropOldShells = async () => {
  const names = await caches.keys();
  await Promise.all(
    names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)),
  );
};

const shell = { match: async (key: string) => (await caches.open(CACHE)).match(key) };

self.addEventListener("install", (event) => {
  // SAFETY: an install event of a service worker is an ExtendableEvent.
  (event as Waiting).waitUntil(install());
});

self.addEventListener("activate", (event) => {
  // SAFETY: an activate event of a service worker is an ExtendableEvent.
  (event as Waiting).waitUntil(dropOldShells());
});

self.addEventListener("fetch", (event) => {
  // SAFETY: a fetch event of a service worker is a FetchEvent.
  const fetching = event as Fetching;
  const answer = answerFromShell(fetching.request, self.location.origin, shell, (request) => fetch(request));
  if (answer !== null) fetching.respondWith(answer);
});
