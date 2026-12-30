import { useForm } from "@tanstack/react-form";

import { PriceDaySchema, type PriceDay, type PriceList } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardPriceActions } from "../hooks/use-dashboard-price-actions.ts";
import { useDashboardStores, useDashboardTenantId } from "../hooks/use-dashboard.ts";
import {
  DashboardPriceListFormSchema,
  DashboardStandardListFormSchema,
  type DashboardPriceListForm,
} from "../schemas/dashboard-price-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { minutesOf, timeOf } from "../utils/dashboard-time.ts";
import { DashboardCheckboxField } from "./dashboard-checkbox-field.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardPriceListDialogProps = {
  readonly list?: PriceList;
  readonly onClose: () => void;
};

const DAY_LABELS = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
  holiday: "Holiday",
} satisfies Record<PriceDay, string>;

const TEXTS = [
  { name: "validFrom", label: "First day (optional)", type: "date" },
  { name: "validTo", label: "Last day (optional)", type: "date" },
  { name: "windowStart", label: "From time (optional)", type: "time" },
  { name: "windowEnd", label: "To time (optional)", type: "time" },
] as const;

const toggled = <Value,>(values: readonly Value[], value: Value, on: boolean) =>
  on ? [...values, value] : values.filter((each) => each !== value);

const formOf = (list: PriceList | undefined): DashboardPriceListForm => ({
  name: list?.name ?? "",
  priority: String(list?.priority ?? 1),
  active: list?.active ?? true,
  validFrom: list?.validFrom ?? "",
  validTo: list?.validTo ?? "",
  days: list?.days ?? [...PriceDaySchema.options],
  windowStart: list?.window ? timeOf(list.window.start) : "",
  windowEnd: list?.window ? timeOf(list.window.end) : "",
  storeIds: list?.storeIds ?? [],
});

const bodyOf = ({
  windowStart,
  windowEnd,
  priority,
  validFrom,
  validTo,
  storeIds,
  ...rest
}: DashboardPriceListForm) => ({
  ...rest,
  priority: Number(priority),
  validFrom: validFrom || null,
  validTo: validTo || null,
  window: windowStart === "" ? null : { start: minutesOf(windowStart), end: minutesOf(windowEnd) },
  storeIds: storeIds.length === 0 ? null : storeIds,
});

// -----
// The standard list always applies, so only its name can change.
// -----
export function DashboardPriceListDialog({ list, onClose }: DashboardPriceListDialogProps) {
  const { addList, updateList } = useDashboardPriceActions();
  const stores = useDashboardStores(useDashboardTenantId());
  const saving = addList.isPending || updateList.isPending;
  const error = addList.error ?? updateList.error;
  const standard = list?.standard === true;
  const form = useForm({
    defaultValues: formOf(list),
    validators: { onSubmit: standard ? DashboardStandardListFormSchema : DashboardPriceListFormSchema },
    onSubmit: ({ value }) => {
      if (list === undefined) addList.mutate(bodyOf(value), { onSuccess: onClose });
      else {
        const body = standard ? { name: value.name } : bodyOf(value);
        updateList.mutate({ listId: list.id, body }, { onSuccess: onClose });
      }
    },
  });
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{list === undefined ? "Add price list" : "Edit price list"}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
          >
            <form.Field name="name">
              {(field) => (
                <DashboardTextField
                  id="list-name"
                  label="Name"
                  value={field.state.value}
                  message={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            {standard ? null : (
              <>
                <form.Field name="priority">
                  {(field) => (
                    <DashboardTextField
                      id="list-priority"
                      label="Priority"
                      value={field.state.value}
                      message={field.state.meta.errors[0]?.message}
                      onChange={field.handleChange}
                    />
                  )}
                </form.Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  {TEXTS.map((text) => (
                    <form.Field key={text.name} name={text.name}>
                      {(field) => (
                        <DashboardTextField
                          id={`list-${text.name}`}
                          label={text.label}
                          type={text.type}
                          value={field.state.value}
                          message={field.state.meta.errors[0]?.message}
                          onChange={field.handleChange}
                        />
                      )}
                    </form.Field>
                  ))}
                </div>
                <form.Field name="days">
                  {(field) => (
                    <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <legend className="mb-2 text-sm font-medium">Days</legend>
                      {PriceDaySchema.options.map((day) => (
                        <DashboardCheckboxField
                          key={day}
                          id={`list-day-${day}`}
                          label={DAY_LABELS[day]}
                          checked={field.state.value.includes(day)}
                          onChange={(on) => field.handleChange(toggled(field.state.value, day, on))}
                        />
                      ))}
                      {field.state.meta.errors[0] === undefined ? null : (
                        <p role="alert" className="col-span-full text-xs text-status-danger">
                          {field.state.meta.errors[0].message}
                        </p>
                      )}
                    </fieldset>
                  )}
                </form.Field>
                <form.Field name="storeIds">
                  {(field) => (
                    <fieldset className="grid gap-2">
                      <legend className="mb-2 text-sm font-medium">Stores (none ticked means every store)</legend>
                      {stores.data?.map((store) => (
                        <DashboardCheckboxField
                          key={store.id}
                          id={`list-store-${store.id}`}
                          label={store.name}
                          checked={field.state.value.includes(store.id)}
                          onChange={(on) => field.handleChange(toggled(field.state.value, store.id, on))}
                        />
                      ))}
                    </fieldset>
                  )}
                </form.Field>
                <form.Field name="active">
                  {(field) => (
                    <DashboardCheckboxField
                      id="list-active"
                      label="Active"
                      checked={field.state.value}
                      onChange={field.handleChange}
                    />
                  )}
                </form.Field>
              </>
            )}
            {error === null ? null : <Alert>{dashboardProblem(error)}</Alert>}
            <Button type="submit" size="large" disabled={saving}>
              {saving ? "Please wait…" : "Save"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
