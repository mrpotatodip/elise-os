import { useState } from "react";

import { Button } from "#/components/ui/button";
import type { ScreenProps } from "#/modules/shared";

import { GolfBagDrop } from "./golf-bag-drop.tsx";
import { GolfFrontDesk } from "./golf-front-desk.tsx";

const VIEWS = [
  { id: "passports", label: "Passports" },
  { id: "bags", label: "Bag drop" },
] as const;

// -----
// Golf's one screen (ADR 0039), with a view for the front desk and one for the
// caddie house. Opened on an order, it shows the passport.
// -----
export function GolfScreen(props: ScreenProps) {
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("passports");
  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <div role="group" aria-label="Golf views" className="flex shrink-0 gap-2">
        {VIEWS.map(({ id, label }) => (
          <Button
            key={id}
            variant={view === id ? "default" : "outline"}
            aria-pressed={view === id}
            onClick={() => {
              props.queue.clearProblem();
              setView(id);
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {view === "bags" ? <GolfBagDrop {...props} /> : <GolfFrontDesk {...props} />}
      </div>
    </div>
  );
}
