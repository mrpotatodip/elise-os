import { useState } from "react";

import { Button } from "#/components/ui/button";

import type { TillItem } from "../utils/terminal-catalogue.ts";
import { formatAmount } from "../utils/terminal-money.ts";

export type TerminalItemsProps = {
  readonly items: readonly TillItem[];
  readonly names: (skuId: string) => string;
  readonly pending: boolean;
  readonly onAdd: (skuId: string, choiceIds: string[]) => void;
};

export function TerminalItems({ items, names, pending, onAdd }: TerminalItemsProps) {
  const [choosing, setChoosing] = useState<TillItem | null>(null);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const choose = (item: TillItem) => {
    if (item.groups.length === 0) {
      onAdd(item.skuId, []);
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
        <h3 className="text-xl font-bold">{choosing.name}</h3>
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
            onAdd(choosing.skuId, [...picked]);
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
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <Button key={item.skuId} variant="secondary" size="tile" disabled={pending} onClick={() => choose(item)}>
          {`${item.name} ${formatAmount(item.price)}`}
        </Button>
      ))}
    </div>
  );
}
