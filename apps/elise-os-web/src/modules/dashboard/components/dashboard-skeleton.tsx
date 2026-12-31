import { Card, CardContent, CardHeader } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";

export type DashboardSkeletonProps = {
  readonly stats?: number;
  readonly tables?: number;
};

// -----
// The shape of a page that is still loading: its stat cards, then its tables.
// -----
export function DashboardSkeleton({ stats = 0, tables = 1 }: DashboardSkeletonProps) {
  return (
    <div role="status" className="grid gap-8">
      <span className="sr-only">Loading…</span>
      {stats === 0 ? null : (
        <div aria-hidden className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-4">
          {Array.from({ length: stats }, (_, index) => (
            <Card key={index} className="grid gap-3 p-5">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-7 w-32" />
            </Card>
          ))}
        </div>
      )}
      {Array.from({ length: tables }, (_, index) => (
        <Card key={index} aria-hidden>
          <CardHeader>
            <Skeleton className="h-4 w-40" />
          </CardHeader>
          <CardContent className="p-0">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex justify-between gap-8 border-b px-5 py-4 last:border-0">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
