import { dashboardKeyOf } from "../utils/dashboard-key.ts";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardKeyFieldProps = {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly message?: string | undefined;
  readonly onChange: (value: string) => void;
};

export function DashboardKeyField({ id, name, value, message, onChange }: DashboardKeyFieldProps) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted-foreground">Advanced</summary>
      <div className="mt-3 grid gap-2">
        <DashboardTextField id={id} label="Key" value={value} message={message} onChange={onChange} />
        <p className="text-xs text-muted-foreground">
          Files and imports name it by this. Left empty, it is{" "}
          <code>{dashboardKeyOf(name, "") || "made from the name"}</code>.
        </p>
      </div>
    </details>
  );
}
