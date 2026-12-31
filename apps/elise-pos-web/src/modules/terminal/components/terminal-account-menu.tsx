import { Menu } from "@base-ui/react/menu";
import { ChevronDown, LogOut, Moon, Sun } from "lucide-react";
import { useState } from "react";

import { initialsOf } from "../utils/terminal-initials.ts";

export type TerminalAccountMenuProps = {
  readonly name: string;
  readonly place: string;
  readonly onSignOut: () => void;
};

const ITEM =
  "flex h-12 cursor-default items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none data-highlighted:bg-accent";

export function TerminalAccountMenu({ name, place, onSignOut }: TerminalAccountMenuProps) {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const Theme = dark ? Sun : Moon;
  const toggle = () => {
    document.documentElement.dataset.theme = dark ? "light" : "dark";
    setDark(!dark);
  };
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`${name}, account`}
        className="flex h-12 items-center gap-2 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span aria-hidden className="grid size-10 place-items-center rounded-full bg-secondary text-sm font-semibold">
          {initialsOf(name)}
        </span>
        <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={8} className="z-50">
          <Menu.Popup className="min-w-56 rounded-xl border bg-popover p-1 shadow-raised">
            <p className="border-b px-3 py-2 text-sm">
              <span className="block font-semibold">{name}</span>
              <span className="text-muted-foreground">{place}</span>
            </p>
            <Menu.Item className={ITEM} onClick={toggle}>
              <Theme aria-hidden className="size-4" />
              {dark ? "Light theme" : "Dark theme"}
            </Menu.Item>
            <Menu.Item className={ITEM} onClick={onSignOut}>
              <LogOut aria-hidden className="size-4" />
              Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
