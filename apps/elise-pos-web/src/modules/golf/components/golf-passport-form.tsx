import { HolesSchema, type TerminalCopy } from "@repo/contracts";
import { useForm } from "@tanstack/react-form";
import { type ReactNode, useId, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { SearchInput } from "#/components/ui/search-input";

import { passportFormSchema, type PassportForm } from "../schemas/golf-passport-form.ts";
import type { PassportDetails } from "../utils/golf-passport-actions.ts";
import { GolfCaddieSelect, type GolfCaddieSelectProps } from "./golf-caddie-select.tsx";

export type GolfPassportFormProps = {
  readonly customers: TerminalCopy["customers"];
  readonly caddies: GolfCaddieSelectProps["caddies"];
  readonly pending: boolean;
  readonly problem: ReactNode;
  // -----
  // Who already has a bag tag, or null when it is free.
  // -----
  readonly tagHeld: (bagTag: string) => string | null;
  readonly newPlayer: (onAdded: (partyId: string) => void) => ReactNode;
  readonly onEdit: () => void;
  readonly onOpen: (details: PassportDetails, bagTag: string) => void;
  readonly onClose: () => void;
};

const EMPTY: PassportForm = {
  playerId: "",
  bagTag: "",
  paperSerial: "",
  holes: "",
  cartNumber: "",
  teeTime: "",
  caddieId: "",
};

const TEXT_FIELDS = [
  { name: "bagTag", label: "Bag tag", type: "text" },
  { name: "paperSerial", label: "Paper serial", type: "text" },
  { name: "cartNumber", label: "Cart number", type: "text" },
  { name: "teeTime", label: "Tee time", type: "time" },
] as const;

// -----
// Enough names to choose from without the list pushing the player's own row
// off the screen; typing narrows it.
// -----
const OFFERED = 12;

const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return time === "" ? null : (hours ?? 0) * 60 + (minutes ?? 0);
};

const detailsOf = ({ playerId, paperSerial, holes, cartNumber, teeTime, caddieId }: PassportForm): PassportDetails => ({
  playerId,
  caddieId: caddieId || null,
  paperSerial: paperSerial.trim(),
  holes: holes === "" ? null : HolesSchema.parse(Number(holes)),
  cartNumber: cartNumber.trim() || null,
  teeTime: minutesOf(teeTime),
});

export function GolfPassportForm(props: GolfPassportFormProps) {
  const { customers, caddies, pending, problem, tagHeld, newPlayer, onEdit, onOpen, onClose } = props;
  const [search, setSearch] = useState("");
  const formId = useId();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: passportFormSchema(tagHeld) },
    onSubmit: ({ value }) => onOpen(detailsOf(value), value.bagTag.trim()),
  });
  const wanted = search.trim().toLowerCase();
  const people = customers.filter((customer) => customer.kind === "person");
  const found = people.filter(({ name }) => name.toLowerCase().includes(wanted));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto p-1 lg:grid-cols-2">
        <div className="space-y-2">
          <form.Field name="playerId">
            {(field) => {
              const message = field.state.meta.errors[0]?.message;
              const player = people.find((each) => each.id === field.state.value);
              if (player !== undefined) {
                return (
                  <div className="flex items-center gap-2 rounded-xl border bg-card p-2 pl-3 shadow-card">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-muted-foreground">Player</span>
                      <span className="block font-semibold break-words">{player.name}</span>
                    </span>
                    <Button variant="ghost" aria-label="Change player" onClick={() => field.handleChange("")}>
                      Change
                    </Button>
                  </div>
                );
              }
              return (
                <div className="space-y-2">
                  <SearchInput
                    aria-label="Find player"
                    placeholder="Find player"
                    value={search}
                    onValueChange={setSearch}
                  />
                  {message === undefined ? null : (
                    <p role="alert" className="text-sm text-status-danger">
                      {message}
                    </p>
                  )}
                  <ul aria-label="Players" className="grid grid-cols-2 gap-2">
                    {found.slice(0, OFFERED).map((customer) => (
                      <li key={customer.id} className="min-w-0">
                        <Button
                          variant="outline"
                          className="h-full w-full justify-start py-2 text-left break-words whitespace-normal"
                          onClick={() => {
                            setSearch("");
                            field.handleChange(customer.id);
                          }}
                        >
                          {customer.name}
                        </Button>
                      </li>
                    ))}
                  </ul>
                  {found.length === 0 && wanted !== "" ? (
                    <p className="text-muted-foreground">No player matches “{search.trim()}”.</p>
                  ) : null}
                  {found.length > OFFERED ? (
                    <p className="text-sm text-muted-foreground">
                      {found.length - OFFERED} more. Type a name to narrow the list.
                    </p>
                  ) : null}
                </div>
              );
            }}
          </form.Field>
          {newPlayer((partyId) => {
            setSearch("");
            form.setFieldValue("playerId", partyId);
          })}
        </div>
        <form
          id={formId}
          noValidate
          className="grid content-start gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            {TEXT_FIELDS.map(({ name, label, type }) => (
              <form.Field key={name} name={name}>
                {(field) => {
                  const message = field.state.meta.errors[0]?.message;
                  return (
                    <label className="block space-y-1">
                      <span className="block text-sm font-medium">{label}</span>
                      <Input
                        type={type}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) => {
                          onEdit();
                          field.handleChange(event.target.value);
                        }}
                        aria-invalid={message !== undefined}
                        autoComplete="off"
                      />
                      {message === undefined ? null : (
                        <span role="alert" className="block text-sm text-status-danger">
                          {message}
                        </span>
                      )}
                    </label>
                  );
                }}
              </form.Field>
            ))}
          </div>
          <form.Field name="holes">
            {(field) => (
              <fieldset className="space-y-1">
                <legend className="text-sm font-medium">Holes</legend>
                <div className="grid grid-cols-4 gap-2">
                  {HolesSchema.options.map(({ value }) => {
                    const chosen = field.state.value === String(value);
                    return (
                      <Button
                        key={value}
                        variant={chosen ? "default" : "outline"}
                        className="px-1"
                        aria-label={`${value} holes`}
                        aria-pressed={chosen}
                        onClick={() => field.handleChange(chosen ? "" : String(value))}
                      >
                        {value}
                      </Button>
                    );
                  })}
                </div>
              </fieldset>
            )}
          </form.Field>
          <form.Field name="caddieId">
            {(field) => <GolfCaddieSelect caddies={caddies} value={field.state.value} onChange={field.handleChange} />}
          </form.Field>
        </form>
      </div>
      {problem}
      <p className="text-sm text-muted-foreground">
        A player and a paper serial are needed. The paper serial is the number printed on the paper passport. The rest
        can be left empty.
      </p>
      <div className="flex justify-end gap-2 border-t pt-3">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" form={formId} className="px-10" disabled={pending}>
          Open passport
        </Button>
      </div>
    </div>
  );
}
