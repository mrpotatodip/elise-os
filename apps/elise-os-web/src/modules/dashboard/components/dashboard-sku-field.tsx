import { Combobox } from "@base-ui/react/combobox";

import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

export type DashboardSkuFieldProps = {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly message?: string | undefined;
  readonly onChange: (skuId: string) => void;
};

type Option = DashboardSkuFieldProps["options"][number];

export function DashboardSkuField({ id, label, value, options, message, onChange }: DashboardSkuFieldProps) {
  const items = options.filter((option) => option.value !== "");
  return (
    <Field id={id} label={label} message={message}>
      <Combobox.Root
        items={items}
        autoHighlight
        value={items.find((option) => option.value === value) ?? null}
        isItemEqualToValue={(item: Option, picked: Option) => item.value === picked.value}
        onValueChange={(picked: Option | null) => onChange(picked?.value ?? "")}
      >
        <Combobox.Input
          id={id}
          placeholder="Type a SKU code or product name"
          aria-invalid={message !== undefined}
          aria-describedby={message === undefined ? undefined : `${id}-error`}
          render={<Input />}
        />
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={4} className="z-[60]">
            <Combobox.Popup className="max-h-72 w-[var(--anchor-width)] overflow-y-auto rounded-xl border bg-popover p-1 text-sm shadow-raised">
              <Combobox.Empty className="px-3 py-2 text-muted-foreground empty:hidden">No SKU matches.</Combobox.Empty>
              <Combobox.List>
                {(option: Option) => (
                  <Combobox.Item
                    key={option.value}
                    value={option}
                    className="cursor-default select-none rounded-lg px-3 py-2 data-[highlighted]:bg-accent"
                  >
                    {option.label}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </Field>
  );
}
