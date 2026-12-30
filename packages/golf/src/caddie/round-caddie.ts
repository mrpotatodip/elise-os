// -----
// Once a round has ended, its caddie is a fact about the day (ADR 0032).
// -----
export const mayChooseCaddie = (roundState: string) => roundState === "checked_in" || roundState === "started";
