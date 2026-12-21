import "server-only";
import type { PlantResponse } from "@/contracts/plants";
import { invalidate } from "../cache";
import { requireOwner } from "../auth/owner";
import { areUuids, notFound, notFoundFor } from "../care/route-helpers";
import { loadPlants } from "../plants";
import { plantLifecycleService } from ".";

/** Shared by `POST …/archive` and `POST …/unarchive`; answers with the Plant as it now stands. */
export async function setArchivedRoute(params: Promise<{ plantId: string }>, archived: boolean): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId } = await params;
  if (!areUuids(plantId)) return notFound();

  try {
    const service = plantLifecycleService();
    await (archived ? service.archive(gate.ownerId, plantId) : service.unarchive(gate.ownerId, plantId));
    invalidate({ kind: "plant-changed", ownerId: gate.ownerId, plantId });
  } catch (error) {
    const response = notFoundFor(error);
    if (response) return response;
    throw error;
  }
  const {
    plants: [plant],
  } = await loadPlants(gate.ownerId, { plantIds: [plantId.toLowerCase()], status: "any", fresh: true });
  if (!plant) return notFound();
  const body: PlantResponse = { plant };
  return Response.json(body);
}
