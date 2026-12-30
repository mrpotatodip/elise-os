import type { ReactNode } from "react";

import { Card } from "#/components/ui/card";

export type DashboardAuthPageProps = {
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
};

export function DashboardAuthPage({ title, description, children }: DashboardAuthPageProps) {
  return (
    <main className="mx-auto grid min-h-svh w-full max-w-md content-start gap-6 px-4 pt-[12svh]">
      <p className="text-center text-base font-semibold tracking-tight">Elise OS</p>
      <Card className="grid gap-5 p-8 shadow-raised">
        <header className="grid gap-1.5">
          <h1 className="text-[26px] font-semibold leading-none tracking-tight">{title}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
        </header>
        {children}
      </Card>
    </main>
  );
}
