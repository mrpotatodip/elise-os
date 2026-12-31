export type ItemTint = { readonly card: string; readonly dot: string };

const DARK_CARD = "dark:border-border dark:bg-card dark:hover:bg-muted";

// -----
// A category takes a colour by its place in the list, so a new category needs
// no setup. Six colours, then they repeat.
// -----
const TINTS: readonly ItemTint[] = [
  {
    card: `border-[oklch(0.87_0.05_240)] bg-[oklch(0.95_0.03_240)] hover:bg-[oklch(0.92_0.045_240)] ${DARK_CARD}`,
    dot: "bg-[oklch(0.75_0.11_240)]",
  },
  {
    card: `border-[oklch(0.9_0.08_100)] bg-[oklch(0.98_0.035_100)] hover:bg-[oklch(0.96_0.065_100)] ${DARK_CARD}`,
    dot: "bg-[oklch(0.82_0.13_100)]",
  },
  {
    card: `border-[oklch(0.9_0.06_175)] bg-[oklch(0.975_0.025_175)] hover:bg-[oklch(0.95_0.045_175)] ${DARK_CARD}`,
    dot: "bg-[oklch(0.74_0.12_175)]",
  },
  {
    card: `border-[oklch(0.89_0.05_20)] bg-[oklch(0.965_0.02_20)] hover:bg-[oklch(0.94_0.035_20)] ${DARK_CARD}`,
    dot: "bg-[oklch(0.7_0.14_25)]",
  },
  {
    card: `border-[oklch(0.89_0.05_310)] bg-[oklch(0.965_0.02_310)] hover:bg-[oklch(0.94_0.035_310)] ${DARK_CARD}`,
    dot: "bg-[oklch(0.68_0.13_310)]",
  },
  {
    card: `border-[oklch(0.89_0.06_140)] bg-[oklch(0.97_0.03_140)] hover:bg-[oklch(0.945_0.045_140)] ${DARK_CARD}`,
    dot: "bg-[oklch(0.7_0.15_140)]",
  },
];

export const tintAt = (index: number) => TINTS[Math.max(0, index) % TINTS.length];
