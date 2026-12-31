import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, Search } from "lucide-react";

import type { SelectOption } from "./select.tsx";

export type SearchSelectProps = {
  readonly id: string;
  readonly options: readonly SelectOption[];
  readonly value: string;
  readonly searchLabel: string;
  readonly onValueChange: (value: string) => void;
};

// -----
// `OptionSelect` for a list too long to scroll: typing in it narrows the rows.
// -----
export function SearchSelect({ id, options, value, searchLabel, onValueChange }: SearchSelectProps) {
  return (
    <Combobox.Root
      items={options}
      value={options.find((option) => option.value === value) ?? null}
      onValueChange={(next) => onValueChange(next?.value ?? "")}
    >
      <Combobox.Trigger
        id={id}
        className="flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-base shadow-control focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Combobox.Value />
        <Combobox.Icon>
          <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
        </Combobox.Icon>
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={4} className="z-[60]">
          <Combobox.Popup className="flex max-h-[min(22.5rem,var(--available-height))] w-[var(--anchor-width)] flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-raised">
            <span className="flex items-center gap-2 border-b px-4 text-muted-foreground">
              <Search aria-hidden className="size-4 shrink-0" />
              <Combobox.Input
                aria-label={searchLabel}
                placeholder={searchLabel}
                className="h-12 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
              />
            </span>
            <Combobox.Empty className="px-4 py-3 text-muted-foreground empty:hidden">No match.</Combobox.Empty>
            <Combobox.List className="min-h-0 overflow-y-auto p-1 empty:p-0">
              {(option: SelectOption) => (
                <Combobox.Item
                  key={option.value}
                  value={option}
                  className="relative flex min-h-12 cursor-default items-center rounded-lg pr-3 pl-9 text-base outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  <Combobox.ItemIndicator className="absolute left-3">
                    <Check aria-hidden className="size-4" />
                  </Combobox.ItemIndicator>
                  {option.label}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
