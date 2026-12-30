import { ApiFailure } from "#/lib/api-client";

export const dashboardProblem = (error: Error) => {
  if (!(error instanceof ApiFailure)) return "Something went wrong. Try again.";
  if (error.code === "INVALID_EMAIL_OR_PASSWORD") return "That email and password did not match.";
  return error.message;
};
