import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "#/lib/cn";

export type InputProps = InputPrimitive.Props;

export function Input({ className, ...props }: InputProps) {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(
        "min-h-12 w-full rounded-lg border border-input bg-card px-3 text-base shadow-control transition-colors placeholder:text-muted-foreground/75 hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}
