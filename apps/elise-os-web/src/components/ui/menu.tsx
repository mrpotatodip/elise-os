import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Ellipsis } from "lucide-react";

import { cn } from "#/lib/cn";

export type MenuAction = {
  readonly label: string;
  readonly destructive?: boolean;
  readonly onSelect: () => void;
};

export type MenuProps = { readonly label: string; readonly actions: readonly MenuAction[] };

export function Menu({ label, actions }: MenuProps) {
  return (
    <MenuPrimitive.Root>
      <MenuPrimitive.Trigger
        aria-label={label}
        className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Ellipsis className="size-4" />
      </MenuPrimitive.Trigger>
      <MenuPrimitive.Portal>
        <MenuPrimitive.Positioner align="end" sideOffset={4} className="z-50">
          <MenuPrimitive.Popup className="min-w-52 rounded-xl border bg-popover p-1 text-sm shadow-raised">
            {actions.map((action) => (
              <MenuPrimitive.Item
                key={action.label}
                className={cn(
                  "cursor-default select-none rounded-lg px-3 py-2 outline-none data-[highlighted]:bg-accent",
                  action.destructive === true && "text-status-danger",
                )}
                onClick={action.onSelect}
              >
                {action.label}
              </MenuPrimitive.Item>
            ))}
          </MenuPrimitive.Popup>
        </MenuPrimitive.Positioner>
      </MenuPrimitive.Portal>
    </MenuPrimitive.Root>
  );
}
