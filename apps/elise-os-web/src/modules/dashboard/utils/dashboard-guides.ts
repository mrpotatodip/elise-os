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
  // -----
  // The steps are a list of what is missing, with no order to follow.
  // -----
  readonly limits?: true;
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
    slug: "open-shift",
    title: "Open a shift with a float",
    audience: "cashiers",
    module: "pos",
    who: "Any signed-in staff member, when no shift is open on the terminal.",
    steps: [
      "Sign in. The “Open shift” screen shows.",
      "Count the cash in the drawer.",
      "Type that amount under “Opening float”.",
      "Tap “Open shift”.",
    ],
    problems: [
      { problem: "The orders show instead.", fix: "A shift is already open. Close it before you open another." },
    ],
  },
  {
    slug: "start-order",
    title: "Start a walk-in or customer order",
    audience: "cashiers",
    module: "pos",
    who: "Any signed-in staff member, while a shift is open.",
    steps: [
      "Pick the customer before you add items. The price can depend on who the customer is.",
      "For a walk-in, tap “New order”.",
      "For a customer, tap “Order for customer”, choose them under “Customer” and tap “Open order”.",
      "To give the order a number of your own, such as a table tag, type it under “External ID” before you tap “Open order”.",
      "Tap each item to add it.",
    ],
    problems: [
      {
        problem: "You added items to a walk-in order that belongs to a customer.",
        fix: "Start an order for the customer. On the walk-in order, tap “Move”, pick each item and move it to the new order.",
      },
      {
        problem: "You added a wrong item.",
        fix: "Tap “Void” on its line and give a reason. This cannot be undone, and an order with a payment cannot be voided.",
      },
      { problem: "You cannot find an order.", fix: "Type its number or the customer’s name under “Find order”." },
    ],
  },
  {
    slug: "add-customer",
    title: "Add a new customer by name",
    audience: "cashiers",
    module: "pos",
    who: "Any signed-in staff member, while a shift is open.",
    steps: [
      "Tap “Order for customer”.",
      "Tap “New customer”.",
      "Type the “Customer name” and tap “Add customer”.",
      "Check that the new name is under “Customer”, then tap “Open order”.",
    ],
    problems: [
      { problem: "The customer may already be listed.", fix: "Search for the name under “Customer” first." },
      {
        problem: "The customer needs another group or more details.",
        fix: "Ask a manager to change them under “Customers” in the dashboard.",
      },
    ],
  },
  {
    slug: "take-cash",
    title: "Take cash and give change",
    audience: "cashiers",
    module: "pos",
    who: "Any signed-in staff member, while a shift is open.",
    steps: [
      "Tap the order.",
      "Tap “Pay”.",
      "If there is more than one way to pay, check that cash is picked.",
      "Enter the money you were given under “Cash received”, or tap a suggested amount.",
      "Tap “Record payment”.",
      "Give the amount shown under “Change”, then tap “Done”.",
    ],
    problems: [
      {
        problem: "“Record payment” cannot be tapped.",
        fix: "The amount is empty or less than the total. The screen says how much it is short by.",
      },
      {
        problem: "The screen says there is no tender type.",
        fix: "Ask a manager to add one under “Tender types” in the dashboard.",
      },
    ],
  },
  {
    slug: "close-shift",
    title: "Close your shift",
    audience: "cashiers",
    module: "pos",
    who: "Any signed-in staff member, while a shift is open.",
    steps: [
      "Below the orders, tap “Close shift”.",
      "Count the cash in the drawer and type it under “Counted cash”. The screen does not show what it expects.",
      "Type a note about the count under “Reason”. It is always needed.",
      "Tap “Review count”.",
      "Check the amount, then tap “Close shift”. A closed shift cannot be changed.",
    ],
    problems: [
      { problem: "The amount you reviewed is wrong.", fix: "Tap “Count again”." },
      { problem: "You are not ready to close.", fix: "Tap “Keep selling”." },
      { problem: "Orders are still unpaid.", fix: "You can still close. They carry over to the next shift." },
      {
        problem: "No variance shows.",
        fix: "The terminal is offline. The variance shows once the close is sent.",
      },
    ],
  },
  {
    slug: "no-internet",
    title: "Work with no internet",
    audience: "cashiers",
    module: "pos",
    who: "Any staff member, on a terminal that has been online since it was paired.",
    steps: [
      "Carry on. You can sign in, take orders, take payments and close the shift.",
      "Do each action once. What is not synced is saved on the terminal.",
      "When the internet is back, the terminal sends it by itself.",
      "Tap the status at the top to see what is not synced.",
    ],
    problems: [
      {
        problem: "The status says an action was refused.",
        fix: "Tap the status, read the action and tell a manager. Tap “Seen” once you have.",
      },
      {
        problem: "A locked staff member cannot be unlocked.",
        fix: "Unlocking works only online. Someone else can sign in meanwhile.",
      },
    ],
  },
  {
    slug: "not-yet",
    title: "What the till cannot do yet",
    audience: "cashiers",
    module: "pos",
    who: "Everyone who uses the till. Do not look for these on screen.",
    limits: true,
    steps: [
      "Give a discount.",
      "Refund money.",
      "Void a paid order, or one of its items.",
      "Take less than the total as a part payment.",
      "Print a receipt.",
      "Record cash paid in or paid out of the drawer.",
      "Record a tip.",
      "Change a closed shift.",
    ],
    problems: [],
  },
  {
    slug: "first-setup",
    title: "Set up the till for the first time",
    audience: "managers",
    module: "pos",
    who: "A manager with “Manage the catalogue”, “Manage prices”, “Manage tender types”, “Manage store settings”, “Manage staff and permission roles” and “Manage terminals”.",
    steps: [
      "Add your categories and tax classes under “Catalogue”, then “Categories and tax classes”.",
      "Add your products with their SKUs and prices, by hand or with “CSV import”.",
      "Add the ways you take payment under “Tender types”.",
      "Add your holidays under “Holidays”, and any extra price list under “Price lists”.",
      "Add your staff and set their staff PINs under “Staff”.",
      "Add the terminal under “Terminals”, and type its pairing code on the till.",
      "On the till, sign in and take one order to check the items and prices.",
    ],
    problems: [
      {
        problem: "An item shows “No price” in the catalogue.",
        fix: "Tap “Set price” on it and add the price.",
      },
      { problem: "The till says there is no tender type.", fix: "Add one under “Tender types”." },
    ],
  },
  {
    slug: "catalogue",
    title: "Add products to the catalogue",
    audience: "managers",
    module: "pos",
    who: "“Manage the catalogue” to add products. “Manage prices” to type a price with a new SKU.",
    steps: [
      "Open “Catalogue”, then “Categories and tax classes”.",
      "Tap “Add category” and “Add tax class” for each one you need.",
      "Open “Catalogue” and tap “Add product”.",
      "Type the “Name”, pick the “Category” and tap “Add product”.",
      "In “Add SKU”, type the code, which never changes, and the price on the Standard list.",
      "Pick the “Tax class” and tap “Add SKU”.",
      "For another size or kind of the same product, tap “Add SKU” again.",
    ],
    example: ["A product “Bottled water” with two SKUs: “WATER-500” at 25.00 and “WATER-1000” at 40.00."],
    problems: [
      { problem: "There is no tax class to pick.", fix: "Add one under “Categories and tax classes” first." },
      { problem: "An item shows “No price”.", fix: "Tap “Set price” on it." },
      { problem: "You no longer sell an item.", fix: "Choose “Archive” in its menu. You can unarchive it later." },
    ],
  },
  {
    slug: "csv-import",
    title: "Add many products or prices from a CSV file",
    audience: "managers",
    module: "pos",
    who: "A manager with both “Manage the catalogue” and “Manage prices”.",
    steps: [
      "Open “CSV import”.",
      "Under “What the file holds”, pick the catalogue or the prices.",
      "Tap “Download template” and fill it in, with at most 1,000 rows and prices written as 150.00.",
      "Choose your file under “File” and pick the date under “New prices start on”.",
      "Tap “Preview” and read the result of each row.",
      "When no row is refused, tap “Apply”.",
    ],
    problems: [
      {
        problem: "“Apply” cannot be tapped.",
        fix: "A row is refused, or nothing would change. Read the notes, fix the file and preview it again.",
      },
      {
        problem: "A price row names a group that is not found.",
        fix: "Write the group’s key, shown on “Customer groups”, or leave the cell blank for all customers.",
      },
    ],
  },
  {
    slug: "price-lists",
    title: "Set up price lists",
    audience: "managers",
    module: "pos",
    who: "A manager with “Manage prices”.",
    steps: [
      "The “Standard” list always applies. Give every item a price on it first.",
      "For other prices, open “Price lists” and tap “Add price list”.",
      "Type the “Name” and “Priority”. The higher priority wins when two lists apply.",
      "Limit it if you need to, by days, dates, times or stores.",
      "Keep “Active” ticked and tap “Add price list”.",
      "Open the list, tap “Add price”, pick the SKU, type the price and “From date”, and tap “Add price”.",
      "To check, open “Price check”, pick the SKU, store and date and time, and tap “Check price”.",
    ],
    example: ["A “Holiday” list with only “Holiday” ticked, and water at 45.00, charges 45.00 on your holidays."],
    problems: [
      {
        problem: "The price on the till did not change.",
        fix: "Check the list is active, and its days, times, stores and “From date”. Then try “Price check”.",
      },
      {
        problem: "A price is wrong.",
        fix: "A price is never edited. Add a new one with a “From date”.",
      },
    ],
  },
  {
    slug: "tender-types",
    title: "Set up tender types",
    audience: "managers",
    module: "pos",
    who: "A manager with “Manage tender types”.",
    steps: [
      "Open “Tender types” and tap “Add tender type”.",
      "Type the “Name” and pick the “Kind”.",
      "For cash, tick “Gives change” and “Opens the drawer”.",
      "For a way to pay that has a number to keep, tick “Needs a reference number”.",
      "Tap “Add tender type”.",
    ],
    example: ["“Cash” gives change. A mobile wallet needs a reference number and gives none."],
    problems: [
      {
        problem: "The till shows no way to pay.",
        fix: "Add a tender type. The till picks it up when it is online.",
      },
    ],
  },
  {
    slug: "holidays",
    title: "Set your store’s holidays",
    audience: "managers",
    who: "A manager with “Manage store settings”.",
    steps: [
      "Pick the store at the top of the dashboard.",
      "Open “Holidays” and tap “Add holiday”.",
      "Pick the “Date”, type the “Name” and tap “Add holiday”.",
      "Do this for each holiday, and for each store.",
    ],
    problems: [
      { problem: "The name is wrong.", fix: "Choose “Rename” in the holiday’s menu." },
      {
        problem: "The date is wrong.",
        fix: "Choose “Remove” in its menu, then add the holiday on the right date.",
      },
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
  {
    slug: "roles-and-staff",
    title: "Set up permission roles and add staff",
    audience: "managers",
    who: "A manager with “Manage staff and permission roles”.",
    steps: [
      "Open “Permission roles” and tap “Add role”.",
      "Type the “Name”, tick only the permissions the job needs, and tap “Add role”.",
      "Open “Staff” and tap “Add staff”.",
      "Type the “Name”, pick the “Role” and the “Stores”, type a staff PIN of 4 to 6 digits, and tap “Add staff”.",
      "To change someone later, choose “Edit role or stores” in their row’s menu.",
      "When someone leaves, choose “End staff role” in their menu.",
    ],
    problems: [
      {
        problem: "A role says “Holds more than your role”.",
        fix: "You cannot change a role that holds a permission you do not hold. Ask someone who holds it.",
      },
      {
        problem: "You ended the wrong staff role.",
        fix: "An ended role cannot be reopened. Add the person again.",
      },
    ],
  },
  {
    slug: "staff-pin",
    title: "Set a staff PIN and unlock a staff member",
    audience: "managers",
    who: "A manager with “Manage staff and permission roles”. You can unlock only someone who holds no permission that you lack.",
    steps: [
      "To set a PIN, open “Staff” and choose “Set PIN” in the person’s menu.",
      "Type the new PIN and tap “Set PIN”.",
      "To unlock someone at the terminal, tap their name, then “Unlock as” with your own name.",
      "Type your own staff PIN and tap “Unlock”. The terminal must be online.",
      "If “Staff” shows an “Unlock” button for them, tap it too, or set a new PIN.",
    ],
    problems: [
      {
        problem: "The terminal still says they are locked after you used the dashboard.",
        fix: "A terminal keeps its own lock. Unlock them on that terminal with “Unlock as”.",
      },
      { problem: "You are the locked one.", fix: "Another manager must unlock you on the terminal." },
    ],
  },
  {
    slug: "dashboard-invite",
    title: "Invite someone to the dashboard",
    audience: "managers",
    who: "A manager with “Manage staff and permission roles”.",
    steps: [
      "Open “Staff” and choose “Invite to the dashboard” in the person’s menu.",
      "Type “Their email or phone” and tap “Make link”.",
      "Tap “Copy link” and send it to them. It works once, for 7 days, and is not shown again.",
      "They open the link and set a password, or tap “I already have a login”.",
    ],
    problems: [
      {
        problem: "The link does not work.",
        fix: "Make a new one. A newer invite replaces the one before.",
      },
    ],
  },
  {
    slug: "add-terminal",
    title: "Add and pair a terminal",
    audience: "managers",
    who: "A manager with “Manage terminals”.",
    steps: [
      "Pick the store at the top of the dashboard.",
      "Open “Terminals” and tap “Add terminal”.",
      "Type a terminal code, such as FD1, and tap “Add terminal”. It starts every order number.",
      "Keep the “Pairing code” on screen. It is shown only once.",
      "On the tablet, open the till, type the pairing code and tap “Pair”.",
    ],
    problems: [
      {
        problem: "The pairing code did not work.",
        fix: "It may be mistyped, already used or too old. Revoke the terminal and add it again.",
      },
    ],
  },
  {
    slug: "revoke-terminal",
    title: "Revoke a lost terminal",
    audience: "managers",
    who: "A manager with “Manage terminals”, and “Manage staff and permission roles” to set the new PINs.",
    steps: [
      "Pick the store at the top of the dashboard.",
      "Open “Terminals” and tap “Revoke” on the lost terminal.",
      "Tap “Revoke terminal”. It cannot be restored.",
      "Write down the names listed under “Set a new staff PIN”. Everyone who could sign in there needs one before they can sell again.",
      "Open “Staff” and choose “Set PIN” for each of them.",
    ],
    problems: [
      {
        problem: "The tablet turns up and says it is no longer paired.",
        fix: "Add a terminal and pair it again. If it still holds actions that were never sent, show that list to whoever checks the cash first.",
      },
    ],
  },
  {
    slug: "daily-check",
    title: "Check each day: sales, shifts and refused actions",
    audience: "managers",
    module: "pos",
    who: "“See money and sales figures” for the daily summary and shifts. Any dashboard staff can read and resolve refused actions.",
    steps: [
      "Pick the store at the top of the dashboard.",
      "Open “Daily summary” and pick the date. Check “Money” against the drawer and the bank, and look at “Sold”.",
      "Open “Shifts”, pick the date, and look at each “Variance”.",
      "Tap a shift to see how its expected cash was worked out.",
      "Open “Refused actions”. For each one, tap “Resolve”, write what was done about it, and tap “Resolve action”.",
    ],
    problems: [
      {
        problem: "A sale is missing.",
        fix: "The terminal may be offline. It sends its actions by itself when it is back online.",
      },
      {
        problem: "A shift shows no expected cash.",
        fix: "It is still open. The figures show after the cashier counts.",
      },
    ],
  },
];

export const dashboardGuides = (modules: readonly string[]) =>
  GUIDES.filter((guide) => guide.module === undefined || modules.includes(guide.module));
