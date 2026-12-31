import { Alert } from "#/components/ui/alert";

export function TerminalUnreadable() {
  return (
    <main className="flex min-h-dvh flex-col justify-center p-6">
      <div className="mx-auto w-full max-w-md space-y-6text-center text-balance">
        <h1 className="text-3xl font-medium tracking-tight">We can’t open this terminal</h1>
        <Alert variant="destructive">
          Your browser wouldn’t let us read what’s saved on this device. Please close the app and open it again.
        </Alert>
      </div>
    </main>
  );
}
