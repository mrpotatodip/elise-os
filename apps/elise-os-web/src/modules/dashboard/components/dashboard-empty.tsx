import type { ReactNode } from "react";

export type DashboardEmptyProps = {
  readonly title: string;
  readonly hint?: string;
  readonly children?: ReactNode;
};

export function DashboardEmpty({ title, hint, children }: DashboardEmptyProps) {
  return (
    <div className="grid justify-items-center gap-2 px-5 py-10 text-center">
      <p className="text-sm font-medium">{title}</p>
      {hint === undefined ? null : <p className="max-w-[48ch] text-sm text-muted-foreground">{hint}</p>}
      {children ? <div className="mt-2">{children}</div> : null}
    </div>
  );
}
