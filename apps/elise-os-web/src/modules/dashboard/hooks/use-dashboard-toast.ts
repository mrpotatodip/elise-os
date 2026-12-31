import { toast } from "sonner";

const SHOWN_MS = 6000;

let undone = 0;

// -----
// One message at a time: a screen's own words replace the plain "Saved". A
// toast whose Undo was pressed is on its way out, so what follows takes a new
// id or it would leave with it.
// -----
const showToast = (text: string, undo?: () => void) => {
  const onClick = () => {
    undone += 1;
    undo?.();
  };
  toast.success(text, {
    id: `dashboard-${undone}`,
    duration: SHOWN_MS,
    action: undo === undefined ? null : { label: "Undo", onClick },
  });
};

export const useDashboardToast = () => showToast;
