import { setArchivedRoute } from "@/server/plant-lifecycle/archive-route";

/** Puts an Archived Plant back on the schedule. Idempotent. */
export async function POST(_request: Request, ctx: RouteContext<"/api/plants/[plantId]/unarchive">): Promise<Response> {
  return setArchivedRoute(ctx.params, false);
}
