import { invalidate } from "@/server/cache";
import { requireOwner } from "@/server/auth/owner";
import { careService } from "@/server/care";
import { areUuids, notFound, notFoundFor } from "@/server/care/route-helpers";
import { closedRecommendationView } from "@/server/care/views";

/** Dismisses an open Recommendation. */
export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/plants/[plantId]/recommendations/[recommendationId]/dismiss">,
): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId, recommendationId } = await ctx.params;
  if (!areUuids(plantId, recommendationId)) return notFound();

  try {
    const closed = await careService().dismiss(gate.ownerId, plantId, recommendationId);
    invalidate({ kind: "recommendation", ownerId: gate.ownerId, plantId });
    return Response.json(closedRecommendationView(closed));
  } catch (error) {
    const response = notFoundFor(error);
    if (response) return response;
    throw error;
  }
}
