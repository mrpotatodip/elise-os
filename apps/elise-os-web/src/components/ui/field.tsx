import type { ReactNode } from "react";

export type FieldProps = {
  readonly id: string;
  readonly label: string;
  readonly message: string | undefined;
  readonly children: ReactNode;
};

// -----
// A label above its control and one error line under it. The control takes
// `id`, and `aria-describedby` of `{id}-error` while there is a message.
// -----
export function Field({ id, label, message, children }: FieldProps) {
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-medium leading-none">
        {label}
      </label>
      {children}
      {message === undefined ? null : (
        <p id={`${id}-error`} role="alert" className="text-xs text-status-danger">
          {message}
        </p>
      )}
    </div>
  );
}
