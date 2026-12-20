import { z } from "zod";
import type { PastCheckInResponse } from "@/contracts/check-ins";
import { requireOwner } from "@/server/auth/owner";
import { CheckInNotFoundError, checkInHistoryService } from "@/server/check-in-history";

const notFound = () => Response.json({ error: "not-found" }, { status: 404 });

/** One past Check-in: its photo and the Health Assessment as written at the time. */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/plants/[plantId]/check-ins/[checkInId]">,
): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId, checkInId } = await ctx.params;
  if (![plantId, checkInId].every((id) => z.uuid().safeParse(id).success)) return notFound();

  try {
    const c = await checkInHistoryService().checkIn(gate.ownerId, plantId, checkInId);
    const body: PastCheckInResponse = {
      checkIn: {
        id: c.id,
        takenAt: c.takenAt.toISOString(),
        photoUrl: c.photoUrl,
        assessment: { status: c.status, summary: c.summary, issues: c.issues, comparison: c.comparison },
      },
    };
    return Response.json(body);
  } catch (error) {
    if (error instanceof CheckInNotFoundError) return notFound();
    throw error;
  }
}
