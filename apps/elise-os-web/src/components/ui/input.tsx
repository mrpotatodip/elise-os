import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "#/lib/cn";

export type InputProps = InputPrimitive.Props;

export function Input({ className, ...props }: InputProps) {
  return (
    <InputPrimitive
      className={cn(
        "min-h-14 w-full rounded-xl border border-border bg-card px-4 text-xl outline-none focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}
