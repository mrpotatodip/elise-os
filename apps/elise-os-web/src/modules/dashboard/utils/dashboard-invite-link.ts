import { ApiFailure } from "#/lib/api-client";

// -----
// The token sits in the fragment, which a browser never sends to a server, so
// it stays out of logs.
// -----
export const dashboardInviteLink = (origin: string, token: string) => `${origin}/dashboard/invite#${token}`;

// -----
// Why a link can never be accepted, or `null` for a failure another try may fix.
// -----
export const dashboardDeadInvite = (error: Error | null) => {
  if (!(error instanceof ApiFailure)) return null;
  if (error.code === "INVITE_USED" || error.code === "INVITE_EXPIRED") return `${error.message}.`;
  if (error.code === "NOT_FOUND") return "This invite link is not valid.";
  return null;
};
