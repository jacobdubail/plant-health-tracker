import type { OpenRecommendationsResponse } from "@/contracts/care";
import { requireOwner } from "@/server/auth/owner";
import { cachedCareService } from "@/server/care";
import { areUuids, notFound, notFoundFor } from "@/server/care/route-helpers";

/** The Plant's open Recommendations, oldest first. */
export async function GET(_request: Request, ctx: RouteContext<"/api/plants/[plantId]/recommendations">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId } = await ctx.params;
  if (!areUuids(plantId)) return notFound();

  try {
    const open = await cachedCareService().openRecommendations(gate.ownerId, plantId);
    const body: OpenRecommendationsResponse = {
      recommendations: open.map(({ id, title, detail, looksResolved, notes }) => ({
        id,
        title,
        detail,
        status: "open",
        looksResolved,
        notes: notes.map((n) => ({ checkInId: n.checkInId, note: n.note, at: n.at.toISOString() })),
      })),
    };
    return Response.json(body);
  } catch (error) {
    const response = notFoundFor(error);
    if (response) return response;
    throw error;
  }
}
