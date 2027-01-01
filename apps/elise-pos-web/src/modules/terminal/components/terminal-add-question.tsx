import { Button } from "#/components/ui/button";
import { TouchDialog } from "#/components/ui/touch-dialog";

export type TerminalAddQuestionProps = {
  readonly question: string;
  readonly pending: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
};

export function TerminalAddQuestion({ question, pending, onCancel, onConfirm }: TerminalAddQuestionProps) {
  return (
    <TouchDialog title={question} onClose={onCancel}>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={pending} onClick={onConfirm}>
          Add again
        </Button>
      </div>
    </TouchDialog>
  );
}
