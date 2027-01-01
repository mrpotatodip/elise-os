// -----
// The Help guides. Screen and button names are copied from the screens, so a
// change to a screen changes its guide in the same pull request.
// -----
export type DashboardGuide = {
  readonly slug: string;
  readonly title: string;
  readonly audience: "cashiers" | "managers";
  // -----
  // A guide with no module is the platform core's, and every tenant sees it.
  // -----
  readonly module?: "pos";
  readonly who: string;
  readonly steps: readonly string[];
  readonly example?: readonly string[];
  readonly problems: readonly { readonly problem: string; readonly fix: string }[];
};

export const DASHBOARD_GUIDE_AUDIENCES = [
  { audience: "cashiers", title: "For cashiers" },
  { audience: "managers", title: "For managers" },
] as const;

const GUIDES: readonly DashboardGuide[] = [
  {
    slug: "sign-in",
    title: "Sign in with your staff PIN",
    audience: "cashiers",
    module: "pos",
    who: "Any staff member with a staff PIN, on a paired terminal.",
    steps: [
      "Open the till on the terminal.",
      "On “Hi there, who’s signing in?”, tap your name.",
      "Type your staff PIN on the number pad.",
      "Tap “Sign in”.",
    ],
    problems: [
      {
        problem: "Your name is not listed.",
        fix: "Ask a manager to set your staff PIN in the dashboard: “Staff”, then “Set PIN” in your row’s menu.",
      },
      { problem: "The PIN is wrong.", fix: "Try again, or ask a manager to set a new one." },
      {
        problem: "You are locked after five wrong tries in a row.",
        fix: "Ask a manager to tap “Unlock as” with their name, type their own staff PIN and tap “Unlock”. This works only while the terminal is online.",
      },
      {
        problem: "The screen says you need a new staff PIN.",
        fix: "Ask a manager to set a new one, then tap “I’ve got my new PIN”.",
      },
      { problem: "There is no internet.", fix: "Sign in as usual. Your staff PIN works offline." },
      { problem: "Another person’s name is on the screen.", fix: "Tap “I’m someone else”." },
    ],
  },
  {
    slug: "customer-groups",
    title: "Set up customer groups and group prices",
    audience: "managers",
    module: "pos",
    who: "“Manage customers” to add groups and put customers in them. “Manage prices” to add prices.",
    steps: [
      "Open “Price lists”, then the “Standard” list.",
      "Tap “Add price” and pick the SKU. Leave “Customer group” and “Channel” as “Any”, type the price and “From date”, and tap “Add price”. Do this for every item you sell.",
      "Open “Customers”, then “Customer groups”.",
      "Tap “Add group”, type the “Group name”, and tap “Add group”.",
      "To give a group to every customer who has none, tap “Make default” on its row.",
      "Open “Customers” and pick a customer. On the “Customer group” card, choose the “Group”.",
      "Open the price list again and tap “Add price”. Pick the SKU and the group under “Customer group”, type the price and “From date”, and tap “Add price”.",
      "To check, open “Price lists”, then “Price check”. Pick the SKU, store and customer group, and tap “Check price”.",
    ],
    example: [
      "A walk-in order has no customer group, so every item needs an all-groups price.",
      "Bottled water: “Any” costs 40.00 and “Members” costs 30.00.",
      "A walk-in pays 40.00. A customer in Members pays 30.00.",
      "With only the Members price, the till cannot sell the water to a walk-in.",
    ],
    problems: [
      {
        problem: "The till has no price for an item.",
        fix: "Add a price on the “Standard” list with “Customer group” and “Channel” as “Any”.",
      },
      {
        problem: "A customer pays the all-groups price instead of the group price.",
        fix: "Check the customer’s group, and the price’s date. Then check the order in “Price check”.",
      },
    ],
  },
];

export const dashboardGuides = (modules: readonly string[]) =>
  GUIDES.filter((guide) => guide.module === undefined || modules.includes(guide.module));
