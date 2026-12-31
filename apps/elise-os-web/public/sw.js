// -----
// The terminal used to be served from this address (ADR 0040). A tablet that
// installed it still runs its service worker, so this one takes its place,
// drops the cached app and unregisters. The device's stored records stay.
// -----
self.addEventListener("install", () => {
  self.skipWaiting();
});

const retire = async () => {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith("elise-shell-")).map((name) => caches.delete(name)));
  await self.registration.unregister();
  const windows = await self.clients.matchAll({ type: "window" });
  await Promise.all(windows.map((client) => client.navigate(client.url)));
};

self.addEventListener("activate", (event) => {
  event.waitUntil(retire());
});
