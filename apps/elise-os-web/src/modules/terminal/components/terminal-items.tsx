import type { TerminalCopy } from "@repo/contracts";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { cn } from "#/lib/cn";

import type { TillItem } from "../utils/terminal-catalogue.ts";
import { itemIcon, tintAt } from "../utils/terminal-item-style.ts";
import { formatAmount } from "../utils/terminal-money.ts";

export type TerminalItemsProps = {
  readonly categories: TerminalCopy["catalogue"]["categories"];
  readonly items: readonly TillItem[];
  readonly names: (skuId: string) => string;
  readonly sold: (skuId: string) => number;
  readonly pending: boolean;
  // -----
  // Null on an order whose lines take no typed note.
  // -----
  readonly noteLabel: string | null;
  readonly onAdd: (skuId: string, choiceIds: string[], note: string) => void;
};

const TAB =
  "flex h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm";

export function TerminalItems({ categories, items, names, sold, pending, noteLabel, onAdd }: TerminalItemsProps) {
  const [note, setNote] = useState("");
  const [choosing, setChoosing] = useState<TillItem | null>(null);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [search, setSearch] = useState("");
  const wanted = search.trim().toLowerCase();
  const found = items.filter((item) =>
    wanted ? item.name.toLowerCase().includes(wanted) : categoryId === "" || item.categoryId === categoryId,
  );
  const tintOf = (id: string) => tintAt(categories.findIndex((category) => category.id === id));
  const choose = (item: TillItem) => {
    if (item.groups.length === 0) {
      onAdd(item.skuId, [], note);
      return;
    }
    setChoosing(item);
    setPicked([]);
  };
  const toggle = (choiceId: string) =>
    setPicked((now) => (now.includes(choiceId) ? now.filter((id) => id !== choiceId) : [...now, choiceId]));

  if (choosing !== null) {
    return (
      <div className="space-y-3">
        <h3 className="text-xl font-semibold">{choosing.name}</h3>
        {choosing.groups.map((group) => (
          <fieldset key={group.id} className="space-y-2">
            <legend className="font-medium">{group.name}</legend>
            <div className="grid grid-cols-2 gap-3">
              {group.choices.map((choice) => (
                <Button
                  key={choice.id}
                  variant={picked.includes(choice.id) ? "primary" : "secondary"}
                  aria-pressed={picked.includes(choice.id)}
                  onClick={() => toggle(choice.id)}
                >
                  {names(choice.skuId)}
                </Button>
              ))}
            </div>
          </fieldset>
        ))}
        <Button
          className="w-full"
          disabled={pending}
          onClick={() => {
            onAdd(choosing.skuId, [...picked], note);
            setChoosing(null);
          }}
        >
          Add {choosing.name}
        </Button>
        <Button variant="ghost" onClick={() => setChoosing(null)}>
          Back
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {noteLabel === null ? null : (
        <label className="block space-y-1">
          <span className="block text-sm font-medium">{noteLabel}</span>
          <Input
            className="min-h-12"
            maxLength={500}
            autoComplete="off"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
      )}
      <Input
        type="search"
        aria-label="Search items"
        placeholder="Search items"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div className="flex overflow-x-auto rounded-lg bg-muted p-1">
        {[{ id: "", name: "All" }, ...categories].map((category) => (
          <button
            type="button"
            key={category.id}
            aria-pressed={!wanted && categoryId === category.id}
            className={TAB}
            onClick={() => {
              setCategoryId(category.id);
              setSearch("");
            }}
          >
            {category.id === "" ? null : (
              <span aria-hidden className={cn("size-3 rounded-full", tintOf(category.id)?.dot)} />
            )}
            {category.name}
          </button>
        ))}
      </div>
      <ul className="grid min-h-0 flex-1 grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] content-start gap-3 overflow-y-auto">
        {found.map((item) => {
          const tint = tintOf(item.categoryId);
          const Icon = itemIcon(item.name);
          const quantity = sold(item.skuId);
          return (
            <li key={item.skuId}>
              <button
                type="button"
                aria-label={`${item.name} ${formatAmount(item.price)}`}
                disabled={pending}
                className={cn(
                  "flex h-[6.75rem] w-full flex-col justify-between gap-1 rounded-xl border bg-card p-3 text-left focus-visible:outline-2 focus-visible:outline-ring active:translate-y-px disabled:opacity-50",
                  tint?.card,
                )}
                onClick={() => choose(item)}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0 truncate text-[15px] font-medium">{item.name}</span>
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg", tint?.chip)}>
                    <Icon aria-hidden className="size-5" />
                  </span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-semibold tabular-nums">{formatAmount(item.price)}</span>
                  {quantity > 0 ? (
                    <span className="grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
                      {quantity}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
