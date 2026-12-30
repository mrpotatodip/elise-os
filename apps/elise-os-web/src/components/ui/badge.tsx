import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        destructive: "border-status-danger/25 bg-status-danger-soft text-status-danger",
        success: "border-status-success/25 bg-status-success-soft text-status-success",
        warning: "border-status-warning/25 bg-status-warning-soft text-status-warning",
        info: "border-status-info/25 bg-status-info-soft text-status-info",
        neutral: "border-status-neutral/20 bg-status-neutral-soft text-status-neutral",
        outline: "border-input text-muted-foreground",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

export type BadgeProps = ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
