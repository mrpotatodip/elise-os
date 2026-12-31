import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "#/lib/cn";

export type InputProps = InputPrimitive.Props & { readonly density?: "touch" | "compact" };

export function Input({ className, density = "touch", ...props }: InputProps) {
  return (
    <InputPrimitive
      className={cn(
        "min-h-12 w-full rounded-lg border border-border bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-destructive",
        density === "compact" && "h-10 min-h-10 border-input bg-background/60 text-sm shadow-control",
        className,
      )}
      {...props}
    />
  );
}
