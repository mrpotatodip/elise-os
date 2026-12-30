import {
  PairTerminalBodySchema,
  PairedTerminalSchema,
  SignInStaffBodySchema,
  StaffSessionSchema,
  TerminalStaffListItemSchema,
  SyncAnswerSchema,
  SyncBodySchema,
  type PairedTerminal,
  type SyncCommand,
} from "@repo/contracts";

import { accepted, fakeCopy } from "./fake-copy.ts";
import { fakeVerifier } from "./fake-verifier.ts";

export const PAIRING_CODE = "7KQ2MB9XTR";

export const PAIRED: PairedTerminal = PairedTerminalSchema.parse({
  credential: "device-credential-1",
  terminal: { id: "01900000-0000-7000-8000-000000000001", code: "FD1" },
  store: { id: "01900000-0000-7000-8000-000000000002", name: "Harbour Shop" },
});

export type FakeStaff = {
  readonly id: string;
  readonly name: string;
  readonly permissions: string[];
  pin: string | null;
  ended: boolean;
};

const staffMember = (id: string, name: string, pin: string, permissions: string[] = []): FakeStaff => ({
  id,
  name,
  permissions,
  pin,
  ended: false,
});

const answer = <Data>(status: number, data: Data) => Response.json({ data, error: null }, { status });

const refuse = (status: number, code: string, message: string) =>
  Response.json({ data: null, error: { code, message } }, { status });

const notFound = () => refuse(404, "NOT_FOUND", "Not found");

export function fakeApi() {
  let pairingCode: string | null = PAIRING_CODE;
  const ana = staffMember("01900000-0000-7000-8000-00000000000a", "Ana Reyes", "4821");
  const ben = staffMember("01900000-0000-7000-8000-00000000000b", "Ben Cruz", "135790", ["staff.manage"]);
  const staff = [ana, ben];

  let revoked = false;
  const revoke = () => {
    revoked = true;
  };
  // -----
  // A manager makes the revoked device a new pairing code.
  // -----
  const allow = () => {
    revoked = false;
    pairingCode = PAIRING_CODE;
  };

  const isPaired = (request: Request) =>
    !revoked && request.headers.get("authorization") === `Bearer ${PAIRED.credential}`;
  const unpaired = () => refuse(401, "UNAUTHORIZED", "Pair this terminal first");

  const pair = async (request: Request) => {
    const body = PairTerminalBodySchema.parse(await request.json());
    if (body.code !== pairingCode) return notFound();
    pairingCode = null;
    return answer(201, PAIRED);
  };

  const listStaff = (request: Request) => {
    if (!isPaired(request)) return unpaired();
    const active = staff.filter((member) => !member.ended);
    return answer(200, TerminalStaffListItemSchema.array().parse(active));
  };

  const signIn = async (request: Request) => {
    if (!isPaired(request)) return unpaired();
    const { staffId, pin } = SignInStaffBodySchema.parse(await request.json());
    const member = staff.find((each) => each.id === staffId && !each.ended);
    if (member === undefined) return notFound();
    if (member.pin === null) return refuse(409, "PIN_NOT_SET", "Ask a manager to set a new staff PIN for you");
    if (member.pin !== pin) return refuse(401, "WRONG_PIN", "That staff PIN is wrong");
    const session = { token: "staff-session", expiresAt: "2027-01-15T22:00:00.000Z", staff: member };
    return answer(201, StaffSessionSchema.parse(session));
  };

  const network = { offline: false, noCopy: false };
  const data = { copy: fakeCopy() };
  const received: SyncCommand[] = [];
  const heldVersions: (number | undefined)[] = [];
  const refusals = new Map<SyncCommand["type"], string>();

  const sync = async (request: Request) => {
    if (!isPaired(request)) return unpaired();
    const { heldPriceVersion, commands } = SyncBodySchema.parse(await request.json());
    heldVersions.push(heldPriceVersion);
    received.push(...commands);
    const results = commands.map((command) => {
      const { commandId, type } = command;
      const code = refusals.get(type) ?? null;
      if (code === null) data.copy = accepted(data.copy, command);
      return { commandId, outcome: code === null ? "sent" : "refused", code, flags: [] };
    });
    return answer(200, SyncAnswerSchema.parse(results));
  };

  const terminalCopy = (request: Request) => {
    if (network.noCopy) throw new TypeError("Failed to fetch");
    // -----
    // Only active staff with a staff PIN have a verifier.
    // -----
    const verifiers = staff.flatMap(({ id, name, permissions, pin, ended }) =>
      pin === null || ended ? [] : [{ id, name, permissions, pinVerifier: fakeVerifier(pin) }],
    );
    return isPaired(request) ? answer(200, { ...data.copy, staff: verifiers }) : unpaired();
  };

  const send: typeof fetch = async (input, init) => {
    if (network.offline) throw new TypeError("Failed to fetch");
    const request = new Request(new URL(String(input), "https://terminal.test"), init);
    const route = `${request.method} ${new URL(request.url).pathname}`;
    if (route === "POST /api/pairings") return pair(request);
    if (route === "GET /api/terminal/staff") return listStaff(request);
    if (route === "POST /api/terminal/session") return signIn(request);
    if (route === "GET /api/terminal/copy") return terminalCopy(request);
    if (route === "POST /api/terminal/sync") return sync(request);
    return notFound();
  };

  return { send, ana, ben, network, revoke, allow, data, received, heldVersions, refusals };
}
