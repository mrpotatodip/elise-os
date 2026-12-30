import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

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
      <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Button size="compact" variant="ghost" onClick={onAdd}>
          {action}
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-4 text-sm text-muted-foreground">{empty}</p>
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
    </Card>
  );
}
