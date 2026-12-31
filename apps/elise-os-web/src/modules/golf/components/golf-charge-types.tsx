import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { SkuChargeType } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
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
        <Button size="compact" onClick={() => setSetting("any")}>
          Set golf charge
        </Button>
      </DashboardPageHeader>
      {setChargeType.error === null || setting !== undefined || clearing !== undefined ? null : (
        <Alert>{dashboardProblem(setChargeType.error)}</Alert>
      )}
      <Card>
        {read.data === undefined ? (
          <DashboardLoadState error={read.error} onRetry={() => void read.refetch()} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Golf charge</TableHead>
                <TableHead>SKUs</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {CHARGES.map((charge) => {
                const skus = read.data.filter((each) => each.chargeType === charge);
                return (
                  <TableRow key={charge}>
                    <TableCell className="whitespace-nowrap font-medium">{GOLF_CHARGE_LABELS[charge]}</TableCell>
                    <TableCell className="w-full">
                      {skus.length === 0 ? (
                        <Badge variant="warning">No SKU yet</Badge>
                      ) : (
                        <ul className="grid gap-1">
                          {skus.map(({ skuId }) => {
                            const product = productOf(skuId);
                            return (
                              <li key={skuId} className="flex items-center gap-3">
                                {product === undefined ? (
                                  <span>{skuName(skuId)}</span>
                                ) : (
                                  <Link
                                    to="/dashboard/catalogue/$productId"
                                    params={{ productId: product.productId }}
                                    className="underline-offset-4 hover:underline"
                                  >
                                    {product.name}
                                  </Link>
                                )}
                                <Button
                                  size="compact"
                                  variant="ghost"
                                  aria-label={`Clear ${nameOf(skuId)}`}
                                  onClick={() => setClearing({ skuId, chargeType: charge })}
                                >
                                  Clear
                                </Button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="compact"
                        variant="secondary"
                        aria-label={`Add a SKU to ${GOLF_CHARGE_LABELS[charge]}`}
                        className="whitespace-nowrap"
                        onClick={() => setSetting(charge)}
                      >
                        Add SKU
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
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
