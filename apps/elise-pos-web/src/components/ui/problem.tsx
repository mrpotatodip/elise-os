export type ProblemProps = {
  readonly problem: { readonly action: string; readonly message: string } | null;
  readonly actions: readonly string[];
};

// -----
// A refused action, said beside the control that asked for it.
// -----
export function Problem({ problem, actions }: ProblemProps) {
  if (problem === null || !actions.includes(problem.action)) return null;
  return (
    <p role="alert" className="font-medium text-destructive">
      {problem.message}
    </p>
  );
}
