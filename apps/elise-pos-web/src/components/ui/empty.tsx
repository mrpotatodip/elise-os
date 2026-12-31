import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

export type EmptyProps = ComponentProps<"div"> & { readonly icon?: LucideIcon };

export function Empty({ icon: Icon, className, children, ...props }: EmptyProps) {
  return (
    <div
      data-slot="empty"
      className={cn(
        "flex min-w-0 flex-col items-center justify-center gap-3 text-balance px-5 py-8 text-center text-[15px] text-muted-foreground",
        className,
      )}
      {...props}
    >
      {Icon === undefined ? null : (
        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-muted">
          <Icon className="size-5" />
        </span>
      )}
      <p className="max-w-sm">{children}</p>
    </div>
  );
}
