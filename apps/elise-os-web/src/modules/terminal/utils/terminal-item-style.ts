import {
  Beer,
  Coffee,
  CupSoda,
  GlassWater,
  type LucideIcon,
  Package,
  Sandwich,
  Shirt,
  Soup,
  Utensils,
} from "lucide-react";

const ICONS: readonly { readonly match: RegExp; readonly icon: LucideIcon }[] = [
  { match: /coffee|latte|\btea\b/iu, icon: Coffee },
  { match: /beer/iu, icon: Beer },
  { match: /water/iu, icon: GlassWater },
  { match: /cola|soda|juice|shake|drink/iu, icon: CupSoda },
  { match: /sandwich|burger/iu, icon: Sandwich },
  { match: /noodle|soup|pancit/iu, icon: Soup },
  { match: /rice|meal|plate/iu, icon: Utensils },
  { match: /shirt|towel|jacket/iu, icon: Shirt },
];

export const itemIcon = (name: string) => ICONS.find(({ match }) => match.test(name))?.icon ?? Package;

export type ItemTint = { readonly card: string; readonly chip: string; readonly dot: string };

const DARK_CARD = "dark:border-border dark:bg-card dark:hover:bg-muted";

// -----
// A category takes a colour by its place in the list, so a new category needs
// no setup. Three colours, then they repeat.
// -----
const TINTS: readonly ItemTint[] = [
  {
    card: `border-[oklch(0.87_0.05_240)] bg-[oklch(0.95_0.03_240)] hover:bg-[oklch(0.92_0.045_240)] ${DARK_CARD}`,
    chip: "bg-[oklch(0.89_0.06_240)] dark:bg-[oklch(0.7_0.12_240/0.16)] dark:text-[oklch(0.8_0.1_240)]",
    dot: "bg-[oklch(0.89_0.06_240)] dark:bg-[oklch(0.75_0.11_240)]",
  },
  {
    card: `border-[oklch(0.9_0.08_100)] bg-[oklch(0.98_0.035_100)] hover:bg-[oklch(0.96_0.065_100)] ${DARK_CARD}`,
    chip: "bg-[oklch(0.93_0.1_100)] dark:bg-[oklch(0.72_0.12_70/0.16)] dark:text-[oklch(0.82_0.11_75)]",
    dot: "bg-[oklch(0.86_0.13_100)] dark:bg-[oklch(0.78_0.12_70)]",
  },
  {
    card: `border-[oklch(0.9_0.06_175)] bg-[oklch(0.975_0.025_175)] hover:bg-[oklch(0.95_0.045_175)] ${DARK_CARD}`,
    chip: "bg-[oklch(0.92_0.075_175)] dark:bg-[oklch(0.7_0.12_155/0.16)] dark:text-[oklch(0.8_0.12_155)]",
    dot: "bg-[oklch(0.84_0.11_175)] dark:bg-[oklch(0.74_0.13_155)]",
  },
];

export const tintAt = (index: number) => TINTS[Math.max(0, index) % TINTS.length];
