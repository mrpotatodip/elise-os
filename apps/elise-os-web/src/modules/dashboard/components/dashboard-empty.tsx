import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

import { Empty, EmptyContent, EmptyDescription, EmptyMedia, EmptyTitle } from "#/components/ui/empty";

export type DashboardEmptyProps = {
  readonly title: string;
  readonly hint: string;
  readonly className?: string;
  readonly children?: ReactNode;
};

export function DashboardEmpty({ title, hint, className, children }: DashboardEmptyProps) {
  return (
    <Empty className={className}>
      <EmptyMedia>
        <Inbox />
      </EmptyMedia>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{hint}</EmptyDescription>
      {children ? <EmptyContent>{children}</EmptyContent> : null}
    </Empty>
  );
}
