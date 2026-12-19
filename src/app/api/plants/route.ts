import {
  createPlantRequestSchema,
  type CreatePlantResponse,
  type ListPlantsResponse,
} from "@/contracts/plants";
import { requireOwner } from "@/server/auth/owner";
import { ensureOwnerSettings } from "@/server/owner-settings";
import { isOwnedPhoto } from "@/server/photos";
import { createPlant, listPlants } from "@/server/plants";

export async function GET(): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  await ensureOwnerSettings(gate.ownerId);
  const body: ListPlantsResponse = { plants: await listPlants(gate.ownerId) };
  return Response.json(body);
}

export async function POST(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const parsed = createPlantRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });
  }
  if (!isOwnedPhoto(gate.ownerId, parsed.data.photoPathname)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const body: CreatePlantResponse = { plant: await createPlant(gate.ownerId, parsed.data) };
  return Response.json(body, { status: 201 });
}
