import type { ListPlantsResponse } from "@/contracts/plants";
import { requireOwner } from "@/server/auth/owner";
import { ensureOwnerSettings } from "@/server/owner-settings";
import { listPlants } from "@/server/plants";

export async function GET(): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  await ensureOwnerSettings(gate.ownerId);
  const body: ListPlantsResponse = { plants: await listPlants(gate.ownerId) };
  return Response.json(body);
}
