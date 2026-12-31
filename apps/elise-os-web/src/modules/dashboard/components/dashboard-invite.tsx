import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Button, buttonVariants } from "#/components/ui/button";

import { useDashboardActions } from "../hooks/use-dashboard-actions.ts";
import { useDashboardInviteActions } from "../hooks/use-dashboard-invite-actions.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { dashboardDeadInvite } from "../utils/dashboard-invite-link.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardAuthPage } from "./dashboard-auth-page.tsx";
import { DashboardInvitePassword } from "./dashboard-invite-password.tsx";
import { DashboardSignIn } from "./dashboard-sign-in.tsx";

export type DashboardInviteProps = {
  readonly token: string;
};

const TITLE = "Your invite";

export function DashboardInvite({ token }: DashboardInviteProps) {
  const me = useDashboardMe();
  const { acceptInvite } = useDashboardInviteActions();
  const { signOut } = useDashboardActions();
  const [signingIn, setSigningIn] = useState(false);
  const dead = token === "" ? "This invite link is not complete." : dashboardDeadInvite(acceptInvite.error);

  if (dead !== null) {
    return (
      <DashboardAuthPage title="Invite not accepted" description="Ask your manager for a new link.">
        <Alert variant="destructive">{dead}</Alert>
      </DashboardAuthPage>
    );
  }
  if (acceptInvite.isSuccess) {
    return (
      <DashboardAuthPage
        title="Invite accepted"
        description={me.data ? "Your login now has access." : "Sign in with your email and new password."}
      >
        <a href="/dashboard" className={buttonVariants({ size: "lg" })}>
          Open the dashboard
        </a>
      </DashboardAuthPage>
    );
  }
  if (me.data === undefined) {
    return (
      <DashboardAuthPage title={TITLE} description={me.error === null ? "Loading…" : "It did not open."}>
        {me.error === null ? null : (
          <>
            <Alert variant="destructive">{dashboardProblem(me.error)}</Alert>
            <Button size="lg" onClick={() => void me.refetch()}>
              Try again
            </Button>
          </>
        )}
      </DashboardAuthPage>
    );
  }
  if (me.data === null) {
    if (signingIn) return <DashboardSignIn onBack={() => setSigningIn(false)} />;
    return (
      <DashboardAuthPage title={TITLE} description="Set a password to get your dashboard login.">
        <DashboardInvitePassword
          pending={acceptInvite.isPending}
          error={acceptInvite.error}
          onSubmit={(password, email) => acceptInvite.mutate({ token, password, email })}
        />
        <Button
          variant="ghost"
          onClick={() => {
            acceptInvite.reset();
            setSigningIn(true);
          }}
        >
          I already have a login
        </Button>
      </DashboardAuthPage>
    );
  }
  const failed = acceptInvite.error ?? signOut.error;
  return (
    <DashboardAuthPage title={TITLE} description={`Signed in as ${me.data.login.email}.`}>
      {failed === null ? null : <Alert variant="destructive">{dashboardProblem(failed)}</Alert>}
      <Button size="lg" disabled={acceptInvite.isPending} onClick={() => acceptInvite.mutate({ token })}>
        {acceptInvite.isPending ? "Please wait…" : "Link this login"}
      </Button>
      <Button
        variant="ghost"
        disabled={signOut.isPending}
        onClick={() => {
          acceptInvite.reset();
          signOut.mutate();
        }}
      >
        Sign out
      </Button>
    </DashboardAuthPage>
  );
}
