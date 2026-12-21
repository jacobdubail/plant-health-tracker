import { completeRecommendationRequestSchema } from "@/contracts/care";
import { invalidate } from "@/server/cache";
import { requireOwner } from "@/server/auth/owner";
import { careService } from "@/server/care";
import { areUuids, notFound, notFoundFor, readJson } from "@/server/care/route-helpers";
import { closedRecommendationView } from "@/server/care/views";

/** Marks an open Recommendation done, with an optional Care Note linked to it. */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/plants/[plantId]/recommendations/[recommendationId]/done">,
): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId, recommendationId } = await ctx.params;
  if (!areUuids(plantId, recommendationId)) return notFound();

  const parsed = completeRecommendationRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });

  try {
    const closed = await careService().complete(gate.ownerId, plantId, recommendationId, parsed.data.note);
    invalidate({ kind: "recommendation", ownerId: gate.ownerId, plantId });
    return Response.json(closedRecommendationView(closed));
  } catch (error) {
    const response = notFoundFor(error);
    if (response) return response;
    throw error;
  }
}
