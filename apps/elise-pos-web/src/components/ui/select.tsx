import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "#/lib/cn";

export type SelectOption = { readonly value: string; readonly label: string };

export type OptionSelectProps = {
  readonly id: string;
  readonly options: readonly SelectOption[];
  readonly value: string;
  readonly disabled?: boolean | undefined;
  readonly onValueChange: (value: string) => void;
};

// -----
// The terminal's dropdown: a list the app draws, with rows a finger can press.
// -----
export function OptionSelect({ id, options, value, disabled = false, onValueChange }: OptionSelectProps) {
  return (
    <SelectPrimitive.Root
      items={options}
      value={value}
      disabled={disabled}
      onValueChange={(next) => onValueChange(next ?? "")}
    >
      <SelectPrimitive.Trigger
        id={id}
        data-slot="select-trigger"
        className="flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-4 text-left text-base shadow-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      >
        <SelectPrimitive.Value data-slot="select-value">
          {() => options.find((option) => option.value === value)?.label ?? ""}
        </SelectPrimitive.Value>
        <SelectPrimitive.Icon>
          <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-[60]">
          <SelectPrimitive.Popup
            data-slot="select-content"
            className="max-h-[var(--available-height)] min-w-[var(--anchor-width)] overflow-y-auto rounded-xl border bg-popover p-1 text-popover-foreground shadow-raised"
          >
            <SelectPrimitive.List>
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  className={cn(
                    "relative flex min-h-12 cursor-default select-none items-center rounded-lg pr-3 pl-9 text-base outline-none",
                    "data-highlighted:bg-accent data-highlighted:text-accent-foreground",
                  )}
                >
                  <SelectPrimitive.ItemIndicator className="absolute left-3">
                    <Check aria-hidden className="size-4" />
                  </SelectPrimitive.ItemIndicator>
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
