import { logWateringsRequestSchema, type LogWateringsResponse } from "@/contracts/waterings";
import { invalidate } from "@/server/cache";
import { requireOwner } from "@/server/auth/owner";
import { loadPlants } from "@/server/plants";
import { FutureWateringError, PlantNotFoundError, wateringService } from "@/server/waterings";

/** Logs a Watering for each Plant in one call ("Watered all due"). All or nothing. */
export async function POST(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const parsed = logWateringsRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const { plantIds, wateredOn } = parsed.data;
    const logged = await wateringService().logWaterings(gate.ownerId, plantIds, wateredOn);
    invalidate({ kind: "waterings", ownerId: gate.ownerId, plantIds: logged.map((w) => w.plantId) });
    const { plants } = await loadPlants(gate.ownerId, { plantIds: logged.map((w) => w.plantId), fresh: true });
    const body: LogWateringsResponse = {
      waterings: logged.map(({ id, plantId, wateredOn: day }) => ({ id, plantId, wateredOn: day })),
      plants,
    };
    return Response.json(body, { status: 201 });
  } catch (error) {
    if (error instanceof PlantNotFoundError) {
      return Response.json({ error: "not-found", plantIds: error.plantIds }, { status: 404 });
    }
    if (error instanceof FutureWateringError) {
      return Response.json({ error: "invalid-request", message: error.message }, { status: 400 });
    }
    throw error;
  }
}
