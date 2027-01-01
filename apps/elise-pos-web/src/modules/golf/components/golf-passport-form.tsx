import { HolesSchema, type TerminalCopy } from "@repo/contracts";
import { useForm } from "@tanstack/react-form";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { SearchInput } from "#/components/ui/search-input";

import { PassportFormSchema, type PassportForm } from "../schemas/golf-passport-form.ts";
import type { PassportDetails } from "../utils/golf-passport-actions.ts";
import { GolfCaddieSelect, type GolfCaddieSelectProps } from "./golf-caddie-select.tsx";
import { GolfGroup } from "./golf-group.tsx";

export type HandedOver = { readonly keyNumber: string };

const NO_BAG = "none";

export type GolfPassportFormProps = {
  readonly customers: TerminalCopy["customers"];
  readonly caddies: GolfCaddieSelectProps["caddies"];
  readonly members: NonNullable<TerminalCopy["golf"]>["members"];
  readonly pending: boolean;
  readonly problem: ReactNode;
  // -----
  // The dropped bags no passport has yet.
  // -----
  readonly bags: NonNullable<TerminalCopy["golf"]>["bags"];
  readonly newPlayer: (onAdded: (partyId: string) => void) => ReactNode;
  readonly onEdit: () => void;
  readonly onOpen: (details: PassportDetails, handed: HandedOver) => void;
  readonly onClose: () => void;
};

const EMPTY: PassportForm = {
  playerId: "",
  bag: "",
  keyNumber: "",
  paperSerial: "",
  holes: "",
  cartNumber: "",
  teeTime: "",
  caddieId: "",
};

const TEXT_FIELDS = [
  { name: "keyNumber", label: "Locker key", type: "text" },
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

const detailsOf = (form: PassportForm): PassportDetails => {
  const { playerId, bag, paperSerial, holes, cartNumber, teeTime, caddieId } = form;
  return {
    playerId,
    bagDropId: bag === NO_BAG ? null : bag,
    caddieId: caddieId || null,
    paperSerial: paperSerial.trim(),
    holes: holes === "" ? null : HolesSchema.parse(Number(holes)),
    cartNumber: cartNumber.trim() || null,
    teeTime: minutesOf(teeTime),
  };
};

export function GolfPassportForm(props: GolfPassportFormProps) {
  const { customers, caddies, members, bags, pending, problem, newPlayer, onEdit, onOpen, onClose } = props;
  const [search, setSearch] = useState("");
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: PassportFormSchema },
    onSubmit: ({ value }) => onOpen(detailsOf(value), { keyNumber: value.keyNumber.trim() }),
  });
  const wanted = search.trim().toLowerCase();
  const people = customers.filter((customer) => customer.kind === "person");
  const numbers = new Map(members.map(({ partyId, number }) => [partyId, number]));
  const numberOf = (partyId: string) => numbers.get(partyId)?.toLowerCase() ?? "";
  // -----
  // A whole member number comes first, so longer ones that hold it cannot push
  // it off the list.
  // -----
  const found = people
    .filter(({ id, name }) => name.toLowerCase().includes(wanted) || numberOf(id).includes(wanted))
    .toSorted((a, b) => Number(numberOf(b.id) === wanted) - Number(numberOf(a.id) === wanted));
  const nameAndNumber = ({ id, name }: (typeof people)[number]) => {
    const number = numbers.get(id);
    return number === undefined ? (
      name
    ) : (
      <span>
        {name} <span className="font-normal text-muted-foreground">{number}</span>
      </span>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="grid min-h-0 flex-1 auto-rows-max gap-4 overflow-y-auto p-1 2xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="relative">
          <GolfGroup
            title="Player"
            description="Who is playing? Find them, or add a new customer."
            className="flex flex-col 2xl:absolute 2xl:inset-0 2xl:overflow-y-auto"
          >
            <form.Field name="playerId">
              {(field) => {
                const message = field.state.meta.errors[0]?.message;
                const player = people.find((each) => each.id === field.state.value);
                if (player !== undefined) {
                  return (
                    <div className="flex items-center gap-2 rounded-xl bg-muted p-2 pl-4">
                      <span className="min-w-0 flex-1 text-lg font-semibold break-words">{nameAndNumber(player)}</span>
                      <Button variant="ghost" aria-label="Change player" onClick={() => field.handleChange("")}>
                        Change
                      </Button>
                    </div>
                  );
                }
                return (
                  <div className="flex min-h-0 flex-col gap-2">
                    <SearchInput
                      aria-label="Find player"
                      placeholder="Name or member number"
                      value={search}
                      onValueChange={setSearch}
                    />
                    {message === undefined ? null : (
                      <p role="alert" className="text-sm text-status-danger">
                        {message}
                      </p>
                    )}
                    <ul
                      aria-label="Players"
                      className="-m-1 grid max-h-96 min-h-24 auto-rows-max gap-2 overflow-y-auto p-1 2xl:max-h-none"
                    >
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
                            {nameAndNumber(customer)}
                          </Button>
                        </li>
                      ))}
                    </ul>
                    {found.length === 0 && wanted !== "" ? (
                      <p className="text-muted-foreground">No player matches “{search.trim()}”.</p>
                    ) : null}
                    {found.length > OFFERED ? (
                      <p className="text-sm text-muted-foreground">
                        {found.length - OFFERED} more. Type a name or number to narrow the list.
                      </p>
                    ) : null}
                  </div>
                );
              }}
            </form.Field>
            <div className="shrink-0">
              {newPlayer((partyId) => {
                setSearch("");
                form.setFieldValue("playerId", partyId);
              })}
            </div>
          </GolfGroup>
        </div>
        <GolfGroup
          title="Details"
          description="Choose their dropped bag, or No bag. Enter the paper serial, the number printed on their paper passport. The rest can be left empty."
        >
          <form
            noValidate
            className="grid content-start gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
          >
            <form.Field name="bag">
              {(field) => {
                const message = field.state.meta.errors[0]?.message;
                const choices = [
                  { value: NO_BAG, label: "No bag" },
                  ...bags.map(({ id, bagTag }) => ({ value: id, label: `Tag ${bagTag}` })),
                ];
                return (
                  <fieldset className="space-y-1">
                    <legend className="text-sm font-medium">Bag</legend>
                    <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto p-1">
                      {choices.map(({ value, label }) => {
                        const chosen = field.state.value === value;
                        return (
                          <Button
                            key={value}
                            variant={chosen ? "default" : "outline"}
                            className="break-all whitespace-normal"
                            aria-pressed={chosen}
                            onClick={() => {
                              onEdit();
                              field.handleChange(value);
                            }}
                          >
                            {label}
                          </Button>
                        );
                      })}
                    </div>
                    {message === undefined ? null : (
                      <p role="alert" className="text-sm text-status-danger">
                        {message}
                      </p>
                    )}
                  </fieldset>
                );
              }}
            </form.Field>
            <div className="grid grid-cols-2 gap-4">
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
              {(field) => (
                <GolfCaddieSelect caddies={caddies} value={field.state.value} onChange={field.handleChange} />
              )}
            </form.Field>
            {problem}
            <div className="space-y-2 border-t pt-4">
              <Button type="submit" className="min-h-14 w-full text-lg font-semibold" disabled={pending}>
                Open passport
              </Button>
              <Button variant="ghost" className="w-full" onClick={onClose}>
                Cancel
              </Button>
            </div>
          </form>
        </GolfGroup>
      </div>
    </div>
  );
}
