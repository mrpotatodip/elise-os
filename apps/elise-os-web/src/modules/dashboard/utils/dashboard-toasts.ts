const SHOWN_MS = 6000;

export type DashboardToastMessage = {
  readonly text: string;
  readonly undo?: () => void;
};

export const dashboardToasts = () => {
  let message: DashboardToastMessage | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const set = (next: DashboardToastMessage | null) => {
    message = next;
    for (const listener of listeners) listener();
  };
  return {
    read: () => message,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    show: (text: string, undo?: () => void) => {
      clearTimeout(timer);
      set(undo === undefined ? { text } : { text, undo });
      timer = setTimeout(() => set(null), SHOWN_MS);
    },
    dismiss: () => {
      clearTimeout(timer);
      set(null);
    },
  };
};

export type DashboardToasts = ReturnType<typeof dashboardToasts>;
