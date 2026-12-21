import type { TodayResponse } from "@/contracts/plants";
import { requireOwner } from "@/server/auth/owner";
import { cachedCareService } from "@/server/care";
import { loadPlants } from "@/server/plants";

/** Plants due for water today and overdue Plants, in the owner's timezone, and the open Recommendation count. */
export async function GET(): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const [{ today, dueToday, overdue }, openRecommendations] = await Promise.all([
    loadPlants(gate.ownerId),
    cachedCareService().openRecommendationCount(gate.ownerId),
  ]);
  const body: TodayResponse = { today, dueToday, overdue, openRecommendations };
  return Response.json(body);
}
