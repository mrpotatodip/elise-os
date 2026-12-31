import type { ReactNode } from "react";

export type DashboardPageHeaderProps = {
  readonly title: string;
  readonly description?: string | undefined;
  readonly children?: ReactNode;
};

export function DashboardPageHeader({ title, description, children }: DashboardPageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="grid min-w-0 gap-1.5">
        <h1 className="text-[26px] font-semibold leading-none tracking-tight">{title}</h1>
        {description === undefined ? null : (
          <p className="max-w-[52ch] text-sm leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {children === undefined ? null : <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}
