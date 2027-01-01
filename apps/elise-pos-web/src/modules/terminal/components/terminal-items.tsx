import type { TerminalCopy } from "@repo/contracts";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";

import { Badge } from "#/components/ui/badge";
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
  "flex h-12 min-w-12 grow items-center justify-center gap-1.5 rounded-lg px-1 text-sm leading-tight font-medium text-muted-foreground active:bg-accent sm:max-lg:whitespace-nowrap xl:px-2 xl:whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm dark:aria-pressed:bg-secondary";

type Group = TillItem["groups"][number];

const picksOf = ({ minPicks, maxPicks }: Group) => {
  if (minPicks === maxPicks) return `Choose ${minPicks}`;
  return minPicks === 0 ? `Choose up to ${maxPicks}` : `Choose ${minPicks} to ${maxPicks}`;
};

const titled = (title: string, onBack: () => void) => (
  <div className="flex items-center gap-2">
    <Button variant="ghost" className="-ml-3 min-w-12 px-0" aria-label="Back" onClick={onBack}>
      <ChevronLeft aria-hidden className="size-5" />
    </Button>
    <h3 className="text-xl font-semibold">{title}</h3>
  </div>
);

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
  // -----
  // The next item starts from every item of the category, not from this search,
  // and takes its own note.
  // -----
  const add = (item: TillItem, choiceIds: string[]) => {
    onAdd(item.skuId, choiceIds, note);
    setSearch("");
    setNote("");
  };
  const choose = (item: TillItem) => {
    setSizing(null);
    if (item.groups.length === 0) {
      add(item, []);
      return;
    }
    setChoosing(item);
    setPicked([]);
  };
  // -----
  // A group of one swaps its choice. A fuller group takes no more than its most.
  // -----
  const toggle = (group: Group, choiceId: string) => {
    if (picked.includes(choiceId)) setPicked(picked.filter((id) => id !== choiceId));
    else if (group.maxPicks === 1)
      setPicked([...picked.filter((id) => !group.choices.some((choice) => choice.id === id)), choiceId]);
    else setPicked([...picked, choiceId]);
  };
  const picksIn = (group: Group) => group.choices.filter((choice) => picked.includes(choice.id)).length;

  if (sizing !== null) {
    return (
      <div className="-m-1 min-h-0 space-y-4 overflow-y-auto p-1">
        {titled(sizing[0]?.product ?? "", () => setSizing(null))}
        <div className="grid grid-cols-2 gap-2">
          {sizing.map((item) => (
            <Button
              key={item.skuId}
              variant="outline"
              className={cn(
                "min-h-24 flex-col items-start justify-between gap-1 rounded-xl p-3 shadow-none",
                tintOf(item.categoryId)?.card,
              )}
              aria-label={`${item.name} ${formatAmount(item.price)}`}
              disabled={pending}
              onClick={() => choose(item)}
            >
              <span className="flex items-center gap-2 text-lg font-semibold">
                <span
                  aria-hidden
                  className={cn("hidden size-2 shrink-0 rounded-full dark:block", tintOf(item.categoryId)?.dot)}
                />
                {item.variant === "" ? item.product : item.variant}
              </span>
              <span className="text-[15px] text-muted-foreground tabular-nums">{formatAmount(item.price)}</span>
            </Button>
          ))}
        </div>
      </div>
    );
  }

  if (choosing !== null) {
    return (
      <div className="-m-1 min-h-0 space-y-4 overflow-y-auto p-1">
        {titled(choosing.name, () => setChoosing(null))}
        {choosing.groups.map((group) => (
          <fieldset key={group.id} className="space-y-2">
            <legend className="font-medium">
              {group.name}
              <span className="ml-2 text-sm font-normal text-muted-foreground">{picksOf(group)}</span>
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {group.choices.map((choice) => (
                <Button
                  key={choice.id}
                  variant={picked.includes(choice.id) ? "default" : "outline"}
                  aria-label={names(choice.skuId)}
                  aria-pressed={picked.includes(choice.id)}
                  className="min-h-16 flex-col gap-0 rounded-xl"
                  disabled={group.maxPicks > 1 && picksIn(group) >= group.maxPicks && !picked.includes(choice.id)}
                  onClick={() => toggle(group, choice.id)}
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
          className="min-h-14 w-full text-lg font-semibold"
          disabled={pending || choosing.groups.some((group) => picksIn(group) < group.minPicks)}
          onClick={() => {
            add(choosing, [...picked]);
            setChoosing(null);
          }}
        >
          Add {choosing.name}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <SearchInput
          className="min-w-52 flex-1"
          aria-label="Search items"
          placeholder="Search items"
          value={search}
          onValueChange={setSearch}
        />
        {noteLabel === null ? null : (
          <Input
            className="w-64"
            aria-label={noteLabel}
            placeholder={`${noteLabel} (optional)`}
            maxLength={500}
            autoComplete="off"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
      </div>
      <div className="grid shrink-0 grid-cols-3 gap-0.5 rounded-xl bg-muted p-1 sm:max-lg:flex xl:flex xl:flex-wrap">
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
        <div className="space-y-2">
          <p role="status" className="text-muted-foreground">
            No item matches “{search.trim()}”.
          </p>
          <Button variant="outline" className="w-full" onClick={() => setSearch("")}>
            Show all items
          </Button>
        </div>
      ) : null}
      <ul className="-mx-1 -mt-1 grid min-h-0 flex-1 grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] content-start gap-2 overflow-y-auto p-1 lg:pb-4 2xl:grid-cols-5 2xl:gap-4">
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
                aria-description={
                  [
                    variants.some((each) => each.bundled) ? "Bundle" : "",
                    quantity > 0 ? `${quantity} on the order` : "",
                  ]
                    .filter(Boolean)
                    .join(", ") || undefined
                }
                disabled={pending}
                className={cn(
                  "flex aspect-square w-full touch-manipulation flex-col justify-between gap-1 rounded-xl border bg-card p-3 text-left 2xl:p-5 transition-[transform,opacity,filter] duration-100 focus-visible:outline-2 focus-visible:outline-ring active:scale-[0.98] active:brightness-95 disabled:opacity-50 disabled:delay-200 motion-reduce:active:scale-100 dark:active:bg-muted",
                  tintOf(item.categoryId)?.card,
                )}
                onClick={() => (many ? setSizing(variants) : choose(item))}
              >
                <span className="flex flex-col items-start gap-1.5">
                  {variants.some((each) => each.bundled) ? (
                    <Badge variant="neutral" className="px-2 py-0 text-xs">
                      Bundle
                    </Badge>
                  ) : null}
                  <span className="flex items-start gap-2">
                    <span
                      aria-hidden
                      className={cn(
                        "mt-1.5 hidden size-2 shrink-0 rounded-full dark:block",
                        tintOf(item.categoryId)?.dot,
                      )}
                    />
                    <span className="line-clamp-2 text-[15px] leading-tight font-medium break-words 2xl:line-clamp-3 2xl:text-xl">
                      {label}
                    </span>
                  </span>
                </span>
                <span className="flex min-h-6 items-center justify-between gap-2">
                  <span className="text-[15px] font-semibold tabular-nums 2xl:text-2xl">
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
