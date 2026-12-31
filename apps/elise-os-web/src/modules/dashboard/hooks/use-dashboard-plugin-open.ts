import { useState } from "react";

// -----
// Whether a plugin's tree is open, kept on this device. A plugin is open until
// the person closes it. Storage can be refused, and the tree still works.
// -----
export function useDashboardPluginOpen(plugin: string) {
  const key = `elise-os.sidebar.${plugin}`;
  const [open, setState] = useState(() => {
    try {
      return window.localStorage.getItem(key) !== "closed";
    } catch {
      return true;
    }
  });
  const setOpen = (next: boolean) => {
    setState(next);
    try {
      window.localStorage.setItem(key, next ? "open" : "closed");
    } catch {
      return;
    }
  };
  return { open, setOpen };
}
