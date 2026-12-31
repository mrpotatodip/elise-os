import type { TerminalCopy } from "@repo/contracts";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { SearchInput } from "#/components/ui/search-input";
import { cn } from "#/lib/cn";

import type { TillItem } from "../utils/terminal-catalogue.ts";
import { tintAt } from "../utils/terminal-item-style.ts";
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
  "flex h-12 min-w-12 items-center justify-center gap-1 rounded-md px-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm";

const byProduct = (items: readonly TillItem[]) => [...Map.groupBy(items, (item) => item.productId).values()];

export function TerminalItems({ categories, items, names, sold, pending, noteLabel, onAdd }: TerminalItemsProps) {
  const [note, setNote] = useState("");
  const [sizing, setSizing] = useState<readonly TillItem[] | null>(null);
  const [choosing, setChoosing] = useState<TillItem | null>(null);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [search, setSearch] = useState("");
  const wanted = search.trim().toLowerCase();
  const found = byProduct(
    items.filter((item) =>
      wanted ? item.name.toLowerCase().includes(wanted) : categoryId === "" || item.categoryId === categoryId,
    ),
  );
  const tintOf = (id: string) => tintAt(categories.findIndex((category) => category.id === id));
  const choose = (item: TillItem) => {
    setSizing(null);
    if (item.groups.length === 0) {
      onAdd(item.skuId, [], note);
      return;
    }
    setChoosing(item);
    setPicked([]);
  };
  const toggle = (choiceId: string) =>
    setPicked((now) => (now.includes(choiceId) ? now.filter((id) => id !== choiceId) : [...now, choiceId]));

  if (sizing !== null) {
    return (
      <div className="space-y-3">
        <h3 className="text-xl font-semibold">{sizing[0]?.product}</h3>
        <div className="grid grid-cols-2 gap-3">
          {sizing.map((item) => (
            <Button
              key={item.skuId}
              variant="outline"
              className="min-h-16 flex-col gap-0"
              aria-label={`${item.name} ${formatAmount(item.price)}`}
              disabled={pending}
              onClick={() => choose(item)}
            >
              <span>{item.variant === "" ? item.product : item.variant}</span>
              <span className="text-sm tabular-nums">{formatAmount(item.price)}</span>
            </Button>
          ))}
        </div>
        <Button variant="ghost" onClick={() => setSizing(null)}>
          Back
        </Button>
      </div>
    );
  }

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
                  variant={picked.includes(choice.id) ? "default" : "outline"}
                  aria-label={names(choice.skuId)}
                  aria-pressed={picked.includes(choice.id)}
                  className="min-h-16 flex-col gap-0"
                  onClick={() => toggle(choice.id)}
                >
                  <span>{names(choice.skuId)}</span>
                  {choice.price === null ? null : (
                    <span className="text-sm tabular-nums">+{formatAmount(choice.price)}</span>
                  )}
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
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {noteLabel === null ? null : (
        <label className="flex items-center gap-3">
          <span className="text-sm font-medium whitespace-nowrap">{noteLabel}</span>
          <Input
            maxLength={500}
            autoComplete="off"
            placeholder="Optional, from the paper slip"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
      )}
      <SearchInput aria-label="Search items" placeholder="Search items" value={search} onValueChange={setSearch} />
      <div className="flex flex-wrap rounded-lg bg-muted p-1">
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
              <span aria-hidden className={cn("size-2 rounded-full", tintOf(category.id)?.dot)} />
            )}
            {category.name}
          </button>
        ))}
      </div>
      {wanted && found.length === 0 ? (
        <p className="text-muted-foreground">No item matches “{search.trim()}”.</p>
      ) : null}
      <ul className="grid min-h-0 flex-1 grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] content-start gap-2 overflow-y-auto">
        {found.map((variants) => {
          const [item] = variants;
          if (item === undefined) return null;
          const many = variants.length > 1;
          const price = Math.min(...variants.map((each) => each.price));
          const from = variants.every((each) => each.price === price) ? "" : "from ";
          const label = many ? item.product : item.name;
          const quantity = variants.reduce((sum, each) => sum + sold(each.skuId), 0);
          return (
            <li key={item.productId}>
              <button
                type="button"
                aria-label={`${label} ${from}${formatAmount(price)}`}
                disabled={pending}
                className={cn(
                  "flex h-[5.5rem] w-full flex-col justify-between gap-1 rounded-xl border bg-card p-3 text-left shadow-card focus-visible:outline-2 focus-visible:outline-ring active:translate-y-px disabled:opacity-50",
                  tintOf(item.categoryId)?.card,
                )}
                onClick={() => (many ? setSizing(variants) : choose(item))}
              >
                <span className="line-clamp-2 text-[15px] leading-tight font-medium">{label}</span>
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-semibold tabular-nums">
                    {from}
                    {formatAmount(price)}
                  </span>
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
