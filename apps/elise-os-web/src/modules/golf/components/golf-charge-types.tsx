import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { SkuChargeType } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";
import {
  DashboardConfirmDialog,
  DashboardLoadState,
  DashboardPageHeader,
  dashboardProblem,
  useDashboardSkuNames,
  useDashboardSkuProducts,
  useDashboardToast,
} from "#/modules/dashboard";

import { useGolfChargeTypeActions, useGolfChargeTypes } from "../hooks/use-golf-charge-types.ts";
import { GOLF_CHARGE_LABELS } from "../utils/golf-charge-labels.ts";
import { GolfChargeTypeForm } from "./golf-charge-type-form.tsx";

export type GolfChargeTypesProps = { readonly send: typeof fetch };

type Charge = keyof typeof GOLF_CHARGE_LABELS;
type Mark = { readonly skuId: string; readonly chargeType: Charge };

const CHARGES: readonly Charge[] = ["green", "cart", "users", "caddie", "insurance", "environmental", "lost_key"];

type MarkedSku = {
  readonly skuId: string;
  readonly productId: string | undefined;
  readonly label: string;
  readonly name: string;
};

type ChargeRow = {
  readonly charge: Charge;
  readonly skus: readonly MarkedSku[];
  readonly onClear: (mark: Mark) => void;
  readonly onAdd: (charge: Charge) => void;
};

function ChargeSkus({ charge, skus, onClear }: ChargeRow) {
  if (skus.length === 0)
    return (
      <Badge status variant="warning">
        No SKU yet
      </Badge>
    );
  return (
    <ul className="grid gap-1">
      {skus.map(({ skuId, productId, label, name }) => (
        <li key={skuId} className="flex items-center gap-3">
          {productId === undefined ? (
            <span>{label}</span>
          ) : (
            <Link
              to="/dashboard/catalogue/$productId"
              params={{ productId }}
              className="underline-offset-4 hover:underline"
            >
              {label}
            </Link>
          )}
          <Button variant="ghost" aria-label={`Clear ${name}`} onClick={() => onClear({ skuId, chargeType: charge })}>
            Clear
          </Button>
        </li>
      ))}
    </ul>
  );
}

const column = dataTableColumns<ChargeRow>();
const COLUMNS = column.columns([
  column.display({
    id: "charge",
    header: "Golf charge",
    meta: { cell: "whitespace-nowrap font-medium" },
    cell: ({ row }) => GOLF_CHARGE_LABELS[row.original.charge],
  }),
  column.display({
    id: "skus",
    header: "SKUs",
    meta: { cell: "w-full" },
    cell: ({ row }) => <ChargeSkus {...row.original} />,
  }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    meta: { cell: "text-right" },
    cell: ({ row }) => (
      <Button
        variant="outline"
        aria-label={`Add a SKU to ${GOLF_CHARGE_LABELS[row.original.charge]}`}
        className="whitespace-nowrap"
        onClick={() => row.original.onAdd(row.original.charge)}
      >
        Add SKU
      </Button>
    ),
  }),
]);

export function GolfChargeTypes({ send }: GolfChargeTypesProps) {
  const read = useGolfChargeTypes(send);
  const skuName = useDashboardSkuNames();
  const productOf = useDashboardSkuProducts();
  const { setChargeType } = useGolfChargeTypeActions(send);
  const toast = useDashboardToast();
  const [setting, setSetting] = useState<Charge | "any">();
  const [clearing, setClearing] = useState<Mark>();
  const nameOf = (skuId: string) => productOf(skuId)?.name ?? skuName(skuId);

  const set = (mark: SkuChargeType) => setChargeType.mutate(mark, { onSuccess: () => setSetting(undefined) });
  const clear = ({ skuId, chargeType }: Mark) =>
    setChargeType.mutate(
      { skuId, chargeType: null },
      {
        onSuccess: () => {
          setClearing(undefined);
          toast(`${GOLF_CHARGE_LABELS[chargeType]} cleared from ${nameOf(skuId)}`, () =>
            setChargeType.mutate({ skuId, chargeType }),
          );
        },
      },
    );

  return (
    <>
      <DashboardPageHeader
        title="Golf charges"
        description="Which SKUs are golf fees or the lost-key charge. Only one SKU is the lost-key charge."
      >
        <Button onClick={() => setSetting("any")}>Set golf charge</Button>
      </DashboardPageHeader>
      {setChargeType.error === null || setting !== undefined || clearing !== undefined ? null : (
        <Alert variant="destructive">{dashboardProblem(setChargeType.error)}</Alert>
      )}
      <Card>
        {read.data === undefined ? (
          <DashboardLoadState error={read.error} onRetry={() => void read.refetch()} />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={CHARGES.map((charge) => ({
              charge,
              skus: read.data
                .filter((each) => each.chargeType === charge)
                .map(({ skuId }) => {
                  const product = productOf(skuId);
                  return {
                    skuId,
                    productId: product?.productId,
                    label: product?.name ?? skuName(skuId),
                    name: nameOf(skuId),
                  };
                }),
              onClear: setClearing,
              onAdd: setSetting,
            }))}
            rowId={(row) => row.charge}
          />
        )}
      </Card>
      {setting === undefined ? null : (
        <GolfChargeTypeForm
          {...(setting === "any" ? {} : { chargeType: setting })}
          pending={setChargeType.isPending}
          error={setChargeType.error}
          onSet={set}
          onClose={() => setSetting(undefined)}
        />
      )}
      {clearing === undefined ? null : (
        <DashboardConfirmDialog
          title={`Clear ${GOLF_CHARGE_LABELS[clearing.chargeType]} from ${nameOf(clearing.skuId)}?`}
          description="It is sold as an ordinary item from now on. Past rounds keep their charges."
          action="Clear golf charge"
          pending={setChargeType.isPending}
          error={setChargeType.error}
          onConfirm={() => clear(clearing)}
          onClose={() => setClearing(undefined)}
        />
      )}
    </>
  );
}
