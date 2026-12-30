import { useCallback, useState, useSyncExternalStore } from "react";

const NARROW = "(max-width: 1023px)";

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

// -----
// The sidebar is a rail when the person collapsed it, and always below 1024px.
// Ctrl or Cmd and B collapses it, wherever the focus is: `shortcut` is a ref
// for the shell's root, which listens while the shell is on screen.
// -----
export function useDashboardSidebar() {
  const [preferred, setPreferred] = useState(false);
  const narrow = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
  const toggle = useCallback(() => setPreferred((collapsed) => !collapsed), []);
  const shortcut = useCallback(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "b") return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);
  return { collapsed: preferred || narrow, canToggle: !narrow, toggle, shortcut };
}
