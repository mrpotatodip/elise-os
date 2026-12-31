// -----
// shadcn's InputOTP, with slots sized for a finger.
// -----
import { OTPInput, OTPInputContext } from "input-otp";
import { Minus } from "lucide-react";
import { useContext, type ComponentProps } from "react";

import { cn } from "#/lib/cn";

export function InputOTP({ className, containerClassName, ...props }: ComponentProps<typeof OTPInput>) {
  return (
    <OTPInput
      data-slot="input-otp"
      containerClassName={cn(
        "flex w-full items-center justify-center gap-2 has-disabled:opacity-50",
        containerClassName,
      )}
      spellCheck={false}
      className={cn("disabled:cursor-not-allowed", className)}
      {...props}
    />
  );
}

export function InputOTPGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="input-otp-group" className={cn("flex flex-1 items-center", className)} {...props} />;
}

export type InputOTPSlotProps = ComponentProps<"div"> & { readonly index: number };

export function InputOTPSlot({ index, className, ...props }: InputOTPSlotProps) {
  const slot = useContext(OTPInputContext).slots[index];
  return (
    <div
      data-slot="input-otp-slot"
      data-active={slot?.isActive}
      className={cn(
        "relative flex h-14 min-w-0 flex-1 items-center justify-center border-y border-r border-input bg-card font-mono text-2xl shadow-control first:rounded-l-lg first:border-l last:rounded-r-lg data-[active=true]:z-10 data-[active=true]:ring-2 data-[active=true]:ring-ring aria-invalid:border-destructive",
        className,
      )}
      {...props}
    >
      {slot?.char}
      {slot?.hasFakeCaret === true ? (
        <span aria-hidden className="pointer-events-none absolute h-6 w-px animate-pulse bg-foreground" />
      ) : null}
    </div>
  );
}

export function InputOTPSeparator(props: ComponentProps<"div">) {
  return (
    <div data-slot="input-otp-separator" role="separator" className="text-muted-foreground" {...props}>
      <Minus aria-hidden className="size-4" />
    </div>
  );
}
