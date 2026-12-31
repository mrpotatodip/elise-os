import { Button } from "#/components/ui/button";

export type TerminalNewPinProps = { readonly name: string; readonly message: string; readonly onDone: () => void };

export function TerminalNewPin({ name, message, onDone }: TerminalNewPinProps) {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">{name} needs a new staff PIN</h1>
      <p role="alert">{message}. Your old PIN no longer works on any terminal.</p>
      <Button onClick={onDone}>I have my new PIN</Button>
    </div>
  );
}
