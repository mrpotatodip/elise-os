import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

export type CardProps = ComponentProps<"div">;

export function Card({ className, ...props }: CardProps) {
  return <div className={cn("overflow-hidden rounded-xl border bg-card shadow-card", className)} {...props} />;
}
