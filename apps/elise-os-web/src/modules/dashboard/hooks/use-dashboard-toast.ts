import { toast } from "sonner";

const SHOWN_MS = 6000;

// -----
// One message at a time: a screen's own words replace the plain "Saved".
// -----
const showToast = (text: string, undo?: () => void) => {
  toast.success(text, {
    id: "dashboard",
    duration: SHOWN_MS,
    action: undo === undefined ? null : { label: "Undo", onClick: undo },
  });
};

export const useDashboardToast = () => showToast;
