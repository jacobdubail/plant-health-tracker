import type { PhotoRejection } from "@/contracts/health";
import {
  createPlantRequestSchema,
  plantStatusFilterSchema,
  type CreatePlantResponse,
  type ListPlantsResponse,
} from "@/contracts/plants";
import { invalidate } from "@/server/cache";
import { requireOwner } from "@/server/auth/owner";
import { checkInService } from "@/server/check-ins";
import { CheckInPhotoNotFoundError } from "@/server/check-ins/check-in-service";
import { HealthAssessorError } from "@/server/health/health-assessor";
import { ensureOwnerSettings, getOwnerSettings } from "@/server/owner-settings";
import { confirmVariants, isOwnedPhoto } from "@/server/photos";
import { listPlants, loadPlants } from "@/server/plants";

/** Active Plants; `?status=archived` lists Archived Plants instead. */
export async function GET(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const status = plantStatusFilterSchema.safeParse(new URL(request.url).searchParams.get("status") ?? undefined);
  if (!status.success) return Response.json({ error: "invalid-request", issues: status.error.issues }, { status: 400 });
  await ensureOwnerSettings(gate.ownerId);
  const body: ListPlantsResponse = { plants: await listPlants(gate.ownerId, status.data) };
  return Response.json(body);
}

/** Adds a Plant through its first Check-in; nothing is saved unless the photo is accepted. */
export async function POST(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const parsed = createPlantRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });
  }
  const { species, nickname, photoPathname, growingConditions, lastWatered } = parsed.data;
  if (!isOwnedPhoto(gate.ownerId, photoPathname)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const [settings, photoVariants] = await Promise.all([
    getOwnerSettings(gate.ownerId),
    confirmVariants(photoPathname, parsed.data.photoVariants),
  ]);
  let result;
  try {
    result = await checkInService().addPlant({
      ownerId: gate.ownerId,
      timeZone: settings.timezone,
      wateringWeekdays: settings.wateringWeekdays,
      species,
      nickname,
      photoPathname,
      photoVariants,
      growingConditions,
      lastWatered,
    });
  } catch (error) {
    if (error instanceof CheckInPhotoNotFoundError) return Response.json({ error: "photo-not-found" }, { status: 404 });
    if (error instanceof HealthAssessorError) {
      console.error(error, error.cause);
      return Response.json({ error: "assessment-unavailable" }, { status: 502 });
    }
    throw error;
  }

  if (result.kind === "rejected") {
    const body: PhotoRejection = { error: "photo-rejected", verdict: result.verdict, reason: result.reason };
    return Response.json(body, { status: 422 });
  }

  invalidate({ kind: "plant-added", ownerId: gate.ownerId, plantId: result.plantId });
  const {
    plants: [plant],
  } = await loadPlants(gate.ownerId, { plantIds: [result.plantId], fresh: true });
  const body: CreatePlantResponse = {
    plant,
    firstCheckIn: {
      id: result.checkInId,
      assessment: result.assessment,
      carePlan: result.carePlan,
      recommendations: result.recommendations.map((r) => ({ ...r, status: "open", looksResolved: false, notes: [] })),
    },
  };
  return Response.json(body, { status: 201 });
}
