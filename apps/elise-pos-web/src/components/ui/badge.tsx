import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-sm font-semibold",
  {
    variants: {
      variant: {
        default: "border-primary/25 bg-primary/15 text-primary-ink",
        success: "border-status-success/25 bg-status-success-soft text-status-success",
        warning: "border-status-warning/25 bg-status-warning-soft text-status-warning",
        neutral: "border-status-neutral/20 bg-status-neutral-soft text-status-neutral",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export type BadgeProps = ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}
