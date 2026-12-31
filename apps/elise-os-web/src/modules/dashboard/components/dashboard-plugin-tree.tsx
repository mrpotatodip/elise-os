import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronDown, Puzzle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "#/lib/cn";

import { useDashboardPluginOpen } from "../hooks/use-dashboard-plugin-open.ts";

// -----
// The tree rows of the elise-lab dashboard's sidebar: an elbow to each row, and
// a line down to the next one.
// -----
const ITEM =
  "relative grid min-w-0 pl-[1.35rem] pb-0.5 before:absolute before:left-0 before:top-0 before:h-4 before:w-3 before:rounded-bl-lg before:border-b before:border-l before:border-input";
const ITEM_LINE = "after:absolute after:bottom-0 after:left-0 after:top-0 after:border-l after:border-input";

export type DashboardPluginTreeProps = {
  readonly title: string;
  readonly icon?: LucideIcon | undefined;
  readonly rowClassName: string;
  readonly items: readonly { readonly key: string; readonly node: ReactNode }[];
};

export function DashboardPluginTree({ title, icon: Icon = Puzzle, rowClassName, items }: DashboardPluginTreeProps) {
  const { open, setOpen } = useDashboardPluginOpen(title);

  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="grid">
      <Collapsible.Trigger className={cn(rowClassName, "w-full text-left")}>
        <Icon className="size-[18px] shrink-0" />
        <span className="flex-1">{title}</span>
        <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 transition-transform", !open && "-rotate-90")} />
      </Collapsible.Trigger>
      <Collapsible.Panel className="h-[var(--collapsible-panel-height)] overflow-hidden transition-[height] duration-200 data-[ending-style]:h-0 data-[starting-style]:h-0">
        <ul aria-label={`${title} screens`} className="ml-[1.3rem] mt-0.5 grid">
          {items.map((entry, index) => (
            <li key={entry.key} className={cn(ITEM, index < items.length - 1 && ITEM_LINE)}>
              {entry.node}
            </li>
          ))}
        </ul>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
