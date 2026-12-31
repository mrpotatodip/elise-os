import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { DashboardProductDetail } from "#/modules/dashboard";

const SearchSchema = z.object({ add: z.literal("sku").optional().catch(undefined) });

export const Route = createFileRoute("/dashboard/catalogue/$productId")({
  validateSearch: SearchSchema,
  component: RouteComponent,
});

function RouteComponent() {
  const { productId } = Route.useParams();
  const { add } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <DashboardProductDetail
      key={productId}
      productId={productId}
      addingSku={add === "sku"}
      onAddingSkuDone={() => {
        if (add !== undefined) void navigate({ search: {}, replace: true });
      }}
    />
  );
}
