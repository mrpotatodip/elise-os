import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "#/lib/cn";

export type InputProps = InputPrimitive.Props;

export function Input({ className, ...props }: InputProps) {
  return (
    <InputPrimitive
      className={cn(
        "min-h-12 w-full rounded-lg border border-border bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}
