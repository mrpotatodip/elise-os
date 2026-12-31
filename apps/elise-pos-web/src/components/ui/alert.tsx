import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

const alertVariants = cva("rounded-xl border p-3 text-sm leading-relaxed", {
  variants: {
    variant: {
      default: "border-border bg-card text-card-foreground",
      destructive: "border-status-danger/25 bg-status-danger-soft font-medium text-status-danger",
      warning: "border-status-warning/25 bg-status-warning-soft text-status-warning",
      info: "border-status-info/25 bg-status-info-soft text-status-info",
    },
  },
  defaultVariants: { variant: "default" },
});

export type AlertProps = ComponentProps<"div"> & VariantProps<typeof alertVariants>;

// -----
// Only a failure interrupts a screen reader.
// -----
export function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <div
      data-slot="alert"
      role={variant === "destructive" ? "alert" : undefined}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}
