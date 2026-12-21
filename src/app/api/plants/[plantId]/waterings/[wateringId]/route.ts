import { z } from "zod";
import type { UndoWateringResponse } from "@/contracts/waterings";
import { invalidate } from "@/server/cache";
import { requireOwner } from "@/server/auth/owner";
import { loadPlants } from "@/server/plants";
import { WateringNotFoundError, wateringService } from "@/server/waterings";

/** Undoes a Watering; the Plant's next due date then counts from the prior Watering. */
export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/plants/[plantId]/waterings/[wateringId]">,
): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const { plantId, wateringId } = await ctx.params;
  const notFound = () => Response.json({ error: "not-found" }, { status: 404 });
  if (!z.uuid().safeParse(plantId).success || !z.uuid().safeParse(wateringId).success) return notFound();

  try {
    await wateringService().undo(gate.ownerId, plantId, wateringId);
    invalidate({ kind: "waterings", ownerId: gate.ownerId, plantIds: [plantId] });
  } catch (error) {
    if (error instanceof WateringNotFoundError) return notFound();
    throw error;
  }
  const { plants: [plant] } = await loadPlants(gate.ownerId, { plantIds: [plantId], fresh: true });
  const body: UndoWateringResponse = { plant };
  return Response.json(body);
}
