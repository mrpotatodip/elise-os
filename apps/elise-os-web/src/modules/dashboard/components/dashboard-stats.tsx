import type { ReactNode } from "react";

import { Card } from "#/components/ui/card";

export type DashboardStatsProps = {
  readonly stats: readonly { readonly label: string; readonly value: ReactNode }[];
};

export function DashboardStats({ stats }: DashboardStatsProps) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-4">
      {stats.map((stat) => (
        <Card key={stat.label} className="grid gap-2 p-5">
          <dt className="text-sm text-muted-foreground">{stat.label}</dt>
          <dd className="text-2xl font-semibold tabular-nums tracking-tight">{stat.value}</dd>
        </Card>
      ))}
    </dl>
  );
}
