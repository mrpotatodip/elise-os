export function registerServiceWorker() {
  if (import.meta.env.SSR || !import.meta.env.PROD) return;
  void navigator.serviceWorker?.register("/sw.js");
}
