export function TerminalUnreadable() {
  return (
    <main className="mx-auto max-w-md space-y-3 p-6">
      <h1 className="text-3xl font-bold">This terminal cannot open</h1>
      <p role="alert">The browser would not read what is stored on this device. Close the app and open it again.</p>
    </main>
  );
}
