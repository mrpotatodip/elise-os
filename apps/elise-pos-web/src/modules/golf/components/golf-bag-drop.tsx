import type { BagDrop } from "@repo/contracts";
import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";

import { Button } from "#/components/ui/button";
import { Empty } from "#/components/ui/empty";
import { Input } from "#/components/ui/input";
import { Problem } from "#/components/ui/problem";
import { SearchInput } from "#/components/ui/search-input";
import type { ScreenProps } from "#/modules/shared";

import { BagDropFormSchema } from "../schemas/golf-bag-drop-form.ts";
import { type BagDropAction, type BagReleaseAction, registerBags } from "../utils/golf-bag-actions.ts";
import { bagState } from "../utils/golf-bag-state.ts";
import { GolfBagRow } from "./golf-bag-row.tsx";

const FIELDS = [
  { name: "bagTag", label: "Bag tag", inputMode: "text" },
  { name: "clubs", label: "Clubs", inputMode: "numeric" },
] as const;

const statusOf = (orders: ScreenProps["orders"], bag: BagDrop) => {
  const { orderId, owes } = bagState(orders, bag);
  if (owes) return "Not paid";
  return orderId === null ? "No passport" : "Paid";
};

// -----
// The first thing on arrival: the caddie house counts the clubs and gives a tag,
// before any passport exists (ADR 0046). After play it counts them again and
// releases the bag of a player who has paid (ADR 0047).
// -----
export function GolfBagDrop({ copy, orders, parts, queue }: Pick<ScreenProps, "copy" | "orders" | "parts" | "queue">) {
  const [search, setSearch] = useState("");
  const [released, setReleased] = useState("");
  const id = useId();
  const release = ({ id: bagDropId, bagTag, clubs }: BagDrop, counted: number) => {
    const action: BagReleaseAction = { type: "bag.release", bagDropId, clubs: counted };
    const differs = counted === clubs ? "" : ` The bag drop counted ${clubs}.`;
    queue.mutate(action, () => setReleased(`Tag ${bagTag} released. Clubs counted: ${counted}.${differs}`));
  };
  const bags = registerBags(parts);
  const form = useForm({
    defaultValues: { bagTag: "", clubs: "" },
    validators: { onSubmit: BagDropFormSchema },
    onSubmit: ({ value, formApi }) => {
      const action: BagDropAction = { type: "bag.drop", bagTag: value.bagTag.trim(), clubs: Number(value.clubs) };
      queue.mutate(action, () => formApi.reset());
    },
  });
  const wanted = search.trim().toLowerCase();
  const found = bags.filter((bag) => bag.bagTag.toLowerCase().includes(wanted));
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: copy.store.timezone,
    hour: "2-digit",
    minute: "2-digit",
  });
  const takenBy = (staffId: string) => copy.staff.find((each) => each.id === staffId)?.name ?? "Staff";

  return (
    <div className="grid gap-6 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-label="Bags" className="flex min-h-0 flex-col gap-3">
        <SearchInput aria-label="Find bag by tag" placeholder="Bag tag" value={search} onValueChange={setSearch} />
        {released === "" ? null : (
          <p role="status" className="text-sm font-medium">
            {released}
          </p>
        )}
        <Problem problem={queue.problem} actions={["bag.release"]} />
        {found.length === 0 ? (
          <Empty className="flex-1">
            {wanted === "" ? "No bags dropped yet." : `No bag matches “${search.trim()}”.`}
          </Empty>
        ) : (
          <ul aria-label="Dropped bags" className="min-h-0 flex-1 space-y-3 overflow-y-auto">
            {found.map((bag) => (
              <GolfBagRow
                key={bag.id}
                bagTag={bag.bagTag}
                clubs={bag.clubs}
                taken={`${takenBy(bag.takenBy)} · ${time.format(new Date(bag.takenAt))}`}
                status={statusOf(orders, bag)}
                pending={queue.isPending}
                onEdit={() => {
                  queue.clearProblem();
                  setReleased("");
                }}
                onRelease={(counted) => release(bag, counted)}
              />
            ))}
          </ul>
        )}
      </section>
      <form
        noValidate
        aria-label="New bag drop"
        className="order-first grid content-start gap-4 lg:order-none"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <h2 className="text-2xl font-semibold tracking-tight">Bag drop</h2>
        {FIELDS.map(({ name, label, inputMode }) => (
          <form.Field key={name} name={name}>
            {(field) => {
              const message = field.state.meta.errors[0]?.message;
              return (
                <div className="space-y-1">
                  <label htmlFor={`${id}-${name}`} className="block text-sm font-medium">
                    {label}
                  </label>
                  <Input
                    id={`${id}-${name}`}
                    inputMode={inputMode}
                    autoComplete="off"
                    value={field.state.value}
                    onChange={(event) => {
                      queue.clearProblem();
                      field.handleChange(event.target.value);
                    }}
                    aria-invalid={message !== undefined}
                  />
                  {message === undefined ? null : (
                    <span role="alert" className="block text-sm text-status-danger">
                      {message}
                    </span>
                  )}
                </div>
              );
            }}
          </form.Field>
        ))}
        <Problem problem={queue.problem} actions={["bag.drop"]} />
        <Button type="submit" className="min-h-14 w-full text-lg font-semibold" disabled={queue.isPending}>
          Record bag
        </Button>
      </form>
    </div>
  );
}
