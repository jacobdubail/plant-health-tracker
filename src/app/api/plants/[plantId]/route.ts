import {
  deletePlantRequestSchema,
  updatePlantRequestSchema,
  type DeletePlantResponse,
  type PlantDetailsResponse,
} from "@/contracts/plants";
import { invalidate } from "@/server/cache";
import { requireOwner } from "@/server/auth/owner";
import { areUuids, notFound, notFoundFor, readJson } from "@/server/care/route-helpers";
import { plantDetailsService } from "@/server/plant-details";
import { DeleteNotConfirmedError, PlantNotArchivedError, plantLifecycleService } from "@/server/plant-lifecycle";

/** The Plant's editable details: nickname, Species and Growing Conditions. */
export async function GET(_request: Request, ctx: RouteContext<"/api/plants/[plantId]">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId } = await ctx.params;
  if (!areUuids(plantId)) return notFound();

  try {
    const body: PlantDetailsResponse = { plant: await plantDetailsService().details(gate.ownerId, plantId) };
    return Response.json(body);
  } catch (error) {
    const response = notFoundFor(error);
    if (response) return response;
    throw error;
  }
}

/** Changes only the fields sent. The next Health Assessment uses the new values. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/plants/[plantId]">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId } = await ctx.params;
  if (!areUuids(plantId)) return notFound();

  const parsed = updatePlantRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });

  try {
    const plant = await plantDetailsService().update(gate.ownerId, plantId, parsed.data);
    invalidate({ kind: "plant-changed", ownerId: gate.ownerId, plantId });
    const body: PlantDetailsResponse = { plant };
    return Response.json(body);
  } catch (error) {
    const response = notFoundFor(error);
    if (response) return response;
    throw error;
  }
}

/** Permanently deletes an Archived Plant, its records and its photos. Body: `{ confirmNickname }`. */
export async function DELETE(request: Request, ctx: RouteContext<"/api/plants/[plantId]">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId } = await ctx.params;
  if (!areUuids(plantId)) return notFound();

  const parsed = deletePlantRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });

  try {
    const { photosDeleted } = await plantLifecycleService().deletePermanently(gate.ownerId, plantId, parsed.data.confirmNickname);
    invalidate({ kind: "plant-changed", ownerId: gate.ownerId, plantId });
    const body: DeletePlantResponse = { id: plantId.toLowerCase(), photosDeleted };
    return Response.json(body);
  } catch (error) {
    if (error instanceof PlantNotArchivedError) return Response.json({ error: "not-archived" }, { status: 409 });
    if (error instanceof DeleteNotConfirmedError) return Response.json({ error: "not-confirmed" }, { status: 422 });
    const response = notFoundFor(error);
    if (response) return response;
    throw error;
  }
}
