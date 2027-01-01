import { Card } from "#/components/ui/card";
import { cn } from "#/lib/cn";

import type { DashboardGuide } from "../utils/dashboard-guides.ts";

export type DashboardGuideSheetProps = { readonly guide: DashboardGuide };

// -----
// The one layout every guide is drawn with, on screen and on paper.
// -----
export function DashboardGuideSheet({ guide }: DashboardGuideSheetProps) {
  return (
    <Card className="print:overflow-visible print:border-0 print:bg-transparent print:shadow-none">
      <article className="grid max-w-[68ch] gap-6 p-5 text-sm leading-relaxed print:p-0">
        <section className="grid gap-2">
          <h2 className="text-base font-semibold">Who can do it</h2>
          <p>{guide.who}</p>
        </section>
        <section className="grid gap-2">
          <h2 className="text-base font-semibold">{guide.limits ? "Not yet" : "Steps"}</h2>
          <ol className={cn("grid gap-2 pl-5", guide.limits ? "list-disc" : "list-decimal")}>
            {guide.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
        {guide.example === undefined ? null : (
          <section className="grid gap-2">
            <h2 className="text-base font-semibold">Example</h2>
            {guide.example.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </section>
        )}
        {guide.problems.length === 0 ? null : (
          <section className="grid gap-2">
            <h2 className="text-base font-semibold">If something goes wrong</h2>
            <dl className="grid gap-3">
              {guide.problems.map(({ problem, fix }) => (
                <div key={problem} className="break-inside-avoid">
                  <dt className="font-medium">{problem}</dt>
                  <dd className="text-muted-foreground">{fix}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </article>
    </Card>
  );
}
