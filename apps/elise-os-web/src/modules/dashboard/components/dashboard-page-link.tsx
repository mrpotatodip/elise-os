import { Link, type LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { buttonVariants } from "#/components/ui/button";

export type DashboardPageLinkProps = {
  readonly to: NonNullable<LinkProps["to"]>;
  readonly children: ReactNode;
};

// -----
// A link to a neighbouring page, drawn as an outline button.
// -----
export function DashboardPageLink({ to, children }: DashboardPageLinkProps) {
  return (
    <Link to={to} className={buttonVariants({ variant: "outline" })}>
      {children}
    </Link>
  );
}
