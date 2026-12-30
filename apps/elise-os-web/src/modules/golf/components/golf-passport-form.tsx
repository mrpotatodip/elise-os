import { HolesSchema, type TerminalCopy } from "@repo/contracts";
import { useForm } from "@tanstack/react-form";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Select } from "#/components/ui/select";

import { PassportFormSchema, type PassportForm } from "../schemas/golf-passport-form.ts";
import type { PassportDetails } from "../utils/golf-passport-actions.ts";
import { GolfCaddieSelect, type GolfCaddieSelectProps } from "./golf-caddie-select.tsx";

export type GolfPassportFormProps = {
  readonly customers: TerminalCopy["customers"];
  readonly caddies: GolfCaddieSelectProps["caddies"];
  readonly pending: boolean;
  readonly newPlayer: (onAdded: (partyId: string) => void) => ReactNode;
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
  const { customers, caddies, pending, newPlayer, onOpen, onClose } = props;
  const [search, setSearch] = useState("");
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: PassportFormSchema },
    onSubmit: ({ value }) => onOpen(detailsOf(value), value.bagTag.trim()),
  });
  const wanted = search.trim().toLowerCase();
  const people = customers.filter((customer) => customer.kind === "person");

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
      <label className="block space-y-1">
        <span className="block text-sm font-medium">Find player</span>
        <Input type="search" className="min-h-12" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      {newPlayer((partyId) => {
        setSearch("");
        form.setFieldValue("playerId", partyId);
      })}
      <form
        noValidate
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="playerId">
          {(field) => {
            const message = field.state.meta.errors[0]?.message;
            return (
              <label className="block space-y-1">
                <span className="block text-sm font-medium">Player</span>
                <Select value={field.state.value} onChange={(event) => field.handleChange(event.target.value)}>
                  <option value="">Choose a player</option>
                  {people
                    .filter(({ id, name }) => id === field.state.value || name.toLowerCase().includes(wanted))
                    .map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name}
                      </option>
                    ))}
                </Select>
                {message === undefined ? null : <span className="block text-destructive">{message}</span>}
              </label>
            );
          }}
        </form.Field>
        {TEXT_FIELDS.map(({ name, label, type }) => (
          <form.Field key={name} name={name}>
            {(field) => {
              const message = field.state.meta.errors[0]?.message;
              return (
                <label className="block space-y-1">
                  <span className="block text-sm font-medium">{label}</span>
                  <Input
                    type={type}
                    className="min-h-12"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={message !== undefined}
                    autoComplete="off"
                  />
                  {message === undefined ? null : <span className="block text-destructive">{message}</span>}
                </label>
              );
            }}
          </form.Field>
        ))}
        <form.Field name="holes">
          {(field) => (
            <label className="block space-y-1">
              <span className="block text-sm font-medium">Holes</span>
              <Select value={field.state.value} onChange={(event) => field.handleChange(event.target.value)}>
                <option value="">Not set</option>
                {HolesSchema.options.map(({ value }) => (
                  <option key={value} value={String(value)}>
                    {value}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </form.Field>
        <form.Field name="caddieId">
          {(field) => <GolfCaddieSelect caddies={caddies} value={field.state.value} onChange={field.handleChange} />}
        </form.Field>
        <div className="grid grid-cols-2 gap-2">
          <Button type="submit" disabled={pending}>
            Open passport
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
