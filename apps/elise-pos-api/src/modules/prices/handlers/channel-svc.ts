import { Effect } from "effect";
import { insertChannel, listChannels } from "@repo/db";

import type { Channel, CreateChannelBody } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

export const listChannelsSvc = (tx: Tx, staff: StaffContext): Effect.Effect<Channel[], DbError> =>
  dbQuery(() => listChannels(tx, staff.tenantId));

export const createChannelSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  body: CreateChannelBody,
): Effect.Effect<Channel, WriteError> => {
  const channel = { id: newId<"Channel">(), ...body };
  return writeQuery(() => insertChannel(tx, staff.tenantId, channel)).pipe(Effect.as(channel));
};
