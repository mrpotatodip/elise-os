import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { DashboardLoadState, DashboardPageHeader, dashboardProblem, useDashboardSkuNames } from "#/modules/dashboard";

import { useGolfChargeTypeActions, useGolfChargeTypes } from "../hooks/use-golf-charge-types.ts";
import { GOLF_CHARGE_LABELS } from "../utils/golf-charge-labels.ts";
import { GolfChargeTypeForm } from "./golf-charge-type-form.tsx";

export type GolfChargeTypesProps = { readonly send: typeof fetch };

export function GolfChargeTypes({ send }: GolfChargeTypesProps) {
  const read = useGolfChargeTypes(send);
  const skuName = useDashboardSkuNames();
  const { setChargeType } = useGolfChargeTypeActions(send);

  return (
    <>
      <DashboardPageHeader
        title="Golf charges"
        description="Which SKUs are golf fees or the lost-key charge. Only one SKU is the lost-key charge."
      />
      {setChargeType.error === null ? null : <Alert>{dashboardProblem(setChargeType.error)}</Alert>}
      <GolfChargeTypeForm pending={setChargeType.isPending} onSet={setChargeType.mutate} />
      <Card>
        {read.data === undefined ? (
          <DashboardLoadState error={read.error} onRetry={() => void read.refetch()} />
        ) : read.data.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No SKU is marked yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Golf charge</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {read.data.map(({ skuId, chargeType }) => (
                <TableRow key={skuId}>
                  <TableCell className="font-medium">{skuName(skuId)}</TableCell>
                  <TableCell>{chargeType === null ? null : GOLF_CHARGE_LABELS[chargeType]}</TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      <Button
                        size="compact"
                        variant="ghost"
                        disabled={setChargeType.isPending}
                        onClick={() => setChargeType.mutate({ skuId, chargeType: null })}
                      >
                        Clear
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
