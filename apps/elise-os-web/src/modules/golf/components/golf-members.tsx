import { useState } from "react";

import type { Membership } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { Input } from "#/components/ui/input";
import { Menu } from "#/components/ui/menu";
import { dataTableColumns } from "#/lib/data-table";
import {
  DashboardConfirmDialog,
  DashboardEmpty,
  DashboardLoadState,
  DashboardPageHeader,
  useDashboardToast,
} from "#/modules/dashboard";

import { useGolfMemberActions, useGolfMembers } from "../hooks/use-golf-members.ts";
import { GolfMemberDialog } from "./golf-member-dialog.tsx";

export type GolfMembersProps = { readonly send: typeof fetch };

type MemberRow = {
  readonly member: Membership;
  readonly onEnd: (member: Membership) => void;
};

const column = dataTableColumns<MemberRow>();
const COLUMNS = column.columns([
  column.display({
    id: "number",
    header: "Number",
    meta: { cell: "tabular-nums" },
    cell: ({ row }) => row.original.member.number,
  }),
  column.display({
    id: "name",
    header: "Name",
    cell: ({ row }) => <span className="font-medium">{row.original.member.name}</span>,
  }),
  column.display({
    id: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge status variant={row.original.member.status === "active" ? "success" : "neutral"}>
        {row.original.member.status === "active" ? "Active" : "Ended"}
      </Badge>
    ),
  }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) =>
      row.original.member.status === "ended" ? null : (
        <div className="flex justify-end">
          <Menu
            label={`Actions for ${row.original.member.name}`}
            actions={[
              { label: "End membership", destructive: true, onSelect: () => row.original.onEnd(row.original.member) },
            ]}
          />
        </div>
      ),
  }),
]);

const matching = (members: readonly Membership[], q: string) => {
  const wanted = q.trim().toLowerCase();
  return members.filter(
    (each) => each.name.toLowerCase().includes(wanted) || each.number.toLowerCase().includes(wanted),
  );
};

export function GolfMembers({ send }: GolfMembersProps) {
  const members = useGolfMembers(send);
  const { endMember } = useGolfMemberActions(send);
  const toast = useDashboardToast();
  const [adding, setAdding] = useState(false);
  const [ending, setEnding] = useState<Membership>();
  const [q, setQ] = useState("");
  const shown = matching(members.data ?? [], q);

  const end = (member: Membership) =>
    endMember.mutate(member.id, {
      onSuccess: () => {
        setEnding(undefined);
        toast(`${member.name}’s membership ended`);
      },
    });

  return (
    <>
      <DashboardPageHeader title="Members" description="Each member has a number of their own.">
        <Button onClick={() => setAdding(true)}>Add member</Button>
      </DashboardPageHeader>
      <Input
        type="search"
        aria-label="Search members"
        placeholder="Name or number"
        className="max-w-xs"
        value={q}
        onChange={(event) => setQ(event.target.value)}
      />
      <Card>
        {members.data === undefined ? (
          <DashboardLoadState error={members.error} onRetry={() => void members.refetch()} />
        ) : members.data.length === 0 ? (
          <DashboardEmpty title="No members yet." hint="Add a customer with their member number." />
        ) : shown.length === 0 ? (
          <DashboardEmpty title="No member matches." hint="Check the name or the number." />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={shown.map((member) => ({ member, onEnd: setEnding }))}
            rowId={(row) => row.member.id}
          />
        )}
      </Card>
      {ending === undefined ? null : (
        <DashboardConfirmDialog
          title={`End ${ending.name}’s membership?`}
          description={`Number ${ending.number} is never used again. You can give them a new membership with a new number.`}
          action="End membership"
          pending={endMember.isPending}
          error={endMember.error}
          onConfirm={() => end(ending)}
          onClose={() => {
            endMember.reset();
            setEnding(undefined);
          }}
        />
      )}
      {!adding ? null : <GolfMemberDialog send={send} onClose={() => setAdding(false)} />}
    </>
  );
}
