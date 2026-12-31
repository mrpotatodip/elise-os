import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "#/lib/cn";

export const buttonVariants = cva(
  "inline-flex touch-manipulation select-none items-center justify-center gap-2 rounded-lg font-medium transition-[background-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-px disabled:pointer-events-none disabled:opacity-40",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary: "border border-border bg-card text-foreground hover:bg-muted",
        ghost: "text-muted-foreground hover:bg-muted",
        destructive: "bg-destructive text-primary-foreground hover:bg-destructive/90",
      },
      size: {
        default: "min-h-12 px-5 text-base",
        key: "min-h-18 text-2xl",
        tile: "min-h-24 flex-col px-3 py-4 text-base",
        compact: "h-9 px-4 text-sm",
        large: "h-10 px-6 text-sm",
        icon: "size-8 shrink-0",
      },
    },
    compoundVariants: [{ variant: "secondary", size: ["compact", "large"], className: "border-input" }],
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export type ButtonProps = ButtonPrimitive.Props & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <ButtonPrimitive className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
