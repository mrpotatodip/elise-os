import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";

import { Button } from "#/components/ui/button";
import { Empty } from "#/components/ui/empty";
import { Input } from "#/components/ui/input";
import { Problem } from "#/components/ui/problem";
import { SearchInput } from "#/components/ui/search-input";
import type { ScreenProps } from "#/modules/shared";

import { BagDropFormSchema } from "../schemas/golf-bag-drop-form.ts";
import type { BagDropAction, GolfRegisterPart } from "../utils/golf-bag-actions.ts";

const FIELDS = [
  { name: "bagTag", label: "Bag tag", inputMode: "text" },
  { name: "clubs", label: "Clubs", inputMode: "numeric" },
] as const;

// -----
// The first thing on arrival: the caddie house counts the clubs and gives a tag,
// before any passport exists (ADR 0046).
// -----
export function GolfBagDrop({ copy, parts, queue }: Pick<ScreenProps, "copy" | "parts" | "queue">) {
  const [search, setSearch] = useState("");
  const id = useId();
  // SAFETY: only golf writes the register's part under its name, always a `GolfRegisterPart`.
  const bags = (parts["golf"] as GolfRegisterPart | undefined)?.bags ?? [];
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
        {found.length === 0 ? (
          <Empty className="flex-1">
            {wanted === "" ? "No bags dropped yet." : `No bag matches “${search.trim()}”.`}
          </Empty>
        ) : (
          <ul aria-label="Dropped bags" className="min-h-0 flex-1 space-y-3 overflow-y-auto">
            {found.map((bag) => (
              <li key={bag.id} className="flex items-center gap-4 rounded-xl border bg-card p-4 shadow-control">
                <span className="min-w-0 flex-1 text-lg font-semibold break-words tabular-nums">Tag {bag.bagTag}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {[
                    `${bag.clubs} ${bag.clubs === 1 ? "club" : "clubs"}`,
                    takenBy(bag.takenBy),
                    time.format(new Date(bag.takenAt)),
                  ].join(" · ")}
                </span>
              </li>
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
