import { setArchivedRoute } from "@/server/plant-lifecycle/archive-route";

/** Archives the Plant: it leaves the Today view, schedules and reminders. Idempotent. */
export async function POST(_request: Request, ctx: RouteContext<"/api/plants/[plantId]/archive">): Promise<Response> {
  return setArchivedRoute(ctx.params, true);
}
