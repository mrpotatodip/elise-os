import { ApiFailure } from "#/lib/api-client";

export const codeOf = (failure: Error) => (failure instanceof ApiFailure ? failure.code : null);

export const isUnreachable = (failure: Error) => ["OFFLINE", "UNAVAILABLE"].includes(codeOf(failure) ?? "");

export const signInProblem = (failure: Error, name: string) =>
  codeOf(failure) === "NOT_FOUND"
    ? `${name} cannot sign in on this terminal. Their staff role may have ended.`
    : failure.message;

export const pairingProblem = (failure: Error) =>
  codeOf(failure) === "NOT_FOUND"
    ? "That pairing code did not work. It may be mistyped, already used or more than a day old."
    : failure.message;
