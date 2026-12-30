import { Input } from "#/components/ui/input";

export type TerminalTextFieldProps = {
  readonly title: string;
  readonly inputMode: "decimal" | "text";
  readonly value: string;
  readonly message: string | undefined;
  readonly onBlur: () => void;
  readonly onChange: (value: string) => void;
};

export function TerminalTextField(props: TerminalTextFieldProps) {
  const { title, inputMode, value, message, onBlur, onChange } = props;
  return (
    <label className="block space-y-2">
      <span className="block font-medium">{title}</span>
      <Input
        value={value}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={message !== undefined}
        inputMode={inputMode}
        autoComplete="off"
      />
      {message === undefined ? null : <span className="block text-destructive">{message}</span>}
    </label>
  );
}
