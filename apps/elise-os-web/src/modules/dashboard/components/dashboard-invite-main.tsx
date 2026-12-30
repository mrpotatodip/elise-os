import { DashboardInvite } from "./dashboard-invite.tsx";
import { DashboardProvider } from "./dashboard-provider.tsx";

export type DashboardInviteMainProps = {
  readonly send: typeof fetch;
  readonly token: string;
};

export function DashboardInviteMain({ send, token }: DashboardInviteMainProps) {
  return (
    <DashboardProvider send={send}>
      <DashboardInvite key={token} token={token} />
    </DashboardProvider>
  );
}
