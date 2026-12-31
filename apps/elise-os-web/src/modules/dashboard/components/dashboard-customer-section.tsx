import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";

import { DashboardEmpty } from "./dashboard-empty.tsx";

export type DashboardCustomerSectionProps = {
  readonly title: string;
  readonly action: string;
  readonly rows: readonly { readonly id: string; readonly label: string; readonly value: string }[];
  readonly empty?: string;
  readonly onAdd: () => void;
};

export function DashboardCustomerSection(props: DashboardCustomerSectionProps) {
  const { title, action, rows, empty = "None recorded.", onAdd } = props;
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle>{title}</CardTitle>
        <Button variant="ghost" onClick={onAdd}>
          {action}
        </Button>
      </CardHeader>
      <CardContent className="overflow-hidden p-0">
        {rows.length === 0 ? (
          <DashboardEmpty title={empty} hint={`Use ${action} to record one.`} />
        ) : (
          <ul className="divide-y text-sm">
            {rows.map((row) => (
              <li key={row.id} className="flex justify-between gap-4 px-5 py-3">
                <span className="text-muted-foreground">{row.label}</span>
                <span className="min-w-0 break-words text-right">{row.value}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
